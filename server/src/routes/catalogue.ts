import {Router} from 'express';
import {z} from 'zod';
import {prisma} from '../db.js';
import {authenticate,allow} from '../middleware/auth.js';

const router=Router();
// Check file signatures as well as the declared MIME type; never serve SVG or HTML.
function validPhoto(value:string|null):boolean {
 if(value===null)return true;
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!match)return false;
 const bytes=Buffer.from(match[2],'base64');
 if(bytes.length>1000000||bytes.toString('base64')!==match[2])return false;
 if(match[1]==='jpeg')return bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
 if(match[1]==='png')return bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 return bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
}
// Only owner-approved, non-medicinal supplies are published. Never expose costs or batch data.
router.get('/',async(_req,res)=>{try{const items=await prisma.product.findMany({where:{active:true,publicListing:true},select:{id:true,name:true,category:true,manufacturer:true,unit:true,description:true,imageData:true,batches:{where:{quantity:{gt:0},OR:[{expiryDate:null},{expiryDate:{gt:new Date()}}]},select:{sellingPrice:true,quantity:true},orderBy:{sellingPrice:'asc'}}},take:200,orderBy:{name:'asc'}});res.json(items.map(({batches,...p})=>({...p,price:batches[0]?.sellingPrice??null,inStock:batches.length>0})));}catch{res.status(500).json({error:'Catalogue unavailable'});}});
router.patch('/:id',authenticate,allow('OWNER'),async(req,res)=>{const p=z.object({description:z.string().max(5000),imageData:z.string().max(1500000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/).nullable(),publicListing:z.boolean(),nonMedicinalConfirmed:z.boolean()}).safeParse(req.body);if(!p.success||p.data.publicListing&&!p.data.nonMedicinalConfirmed)return res.status(400).json({error:'Valid image and non-medicinal confirmation required'});if(!validPhoto(p.data.imageData))return res.status(400).json({error:'Invalid photo file'});try{const {nonMedicinalConfirmed,...data}=p.data;const item=await prisma.$transaction(async tx=>{const item=await tx.product.update({where:{id:(req.params.id as string)},data});await tx.auditLog.create({data:{userId:req.user!.id,action:'UPDATE',entity:'Product',entityId:item.id,metadata:{publicListing:data.publicListing}}});return item});res.json({id:item.id});}catch{res.status(500).json({error:'Could not save listing'});}});
export default router;
