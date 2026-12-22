import {Router} from 'express'; import {z} from 'zod'; import {prisma} from '../db.js'; import {allow} from '../middleware/auth.js'; import {audit} from '../services/audit.js';
import type { Prisma } from '@prisma/client';
const router=Router();
// The POS needs a searchable page of products, including items with no sellable stock.
router.get('/pos', async (req, res) => {
 const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
 const requestedPage = Number(req.query.page ?? 1);
 const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1000000 ? requestedPage : 1;
 const pageSize = 24;
 const where: Prisma.ProductWhereInput = {
  active: true,
  ...(q ? { OR: [
   { name: { contains: q, mode: 'insensitive' } },
   { genericName: { contains: q, mode: 'insensitive' } },
   { sku: { contains: q, mode: 'insensitive' } },
   { barcode: { contains: q, mode: 'insensitive' } },
   { category: { contains: q, mode: 'insensitive' } }
  ] } : {})
 };
 try {
  const [total, items] = await Promise.all([
   prisma.product.count({ where }),
   prisma.product.findMany({
    where, skip: (page - 1) * pageSize, take: pageSize,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
     id: true, name: true, sku: true, barcode: true, genericName: true, category: true, unit: true, imageData: true,
     batches: {
      where: { quantity: { gt: 0 }, OR: [{ expiryDate: null }, { expiryDate: { gt: new Date() } }] },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, batchNumber: true, expiryDate: true, quantity: true, sellingPrice: true }
     }
    }
   })
  ]);
  res.json({ items, total, page, pageSize });
 } catch (error) {
  console.error('Could not load POS products', error);
  res.status(503).json({ error: 'Could not load products from the store database. Please try again.' });
 }
});
router.get('/',async(req,res)=>{const q=String(req.query.q??'');const products=await prisma.product.findMany({where:{active:true,...(q?{OR:[{name:{contains:q,mode:'insensitive'}},{sku:{contains:q,mode:'insensitive'}},{barcode:{contains:q}}]}:{})},include:{batches:{where:{quantity:{gt:0}},orderBy:{expiryDate:'asc'}}},orderBy:{name:'asc'},take:200});res.json(products)});
router.post('/',allow('OWNER','MANAGER','INVENTORY'),async(req,res)=>{const schema=z.object({sku:z.string().min(1),barcode:z.string().optional(),name:z.string().min(2),genericName:z.string().optional(),manufacturer:z.string().optional(),category:z.string().optional(),unit:z.string().default('unit'),reorderLevel:z.number().int().min(0).default(5),batchNumber:z.string().min(1),expiryDate:z.string().optional(),purchasePrice:z.number().nonnegative(),sellingPrice:z.number().nonnegative(),quantity:z.number().int().min(0)});const p=schema.safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid product data',details:p.error.flatten()});try{const d=p.data;const result=await prisma.$transaction(async tx=>{const product=await tx.product.create({data:{sku:d.sku,barcode:d.barcode||null,name:d.name,genericName:d.genericName,manufacturer:d.manufacturer,category:d.category,unit:d.unit,reorderLevel:d.reorderLevel}});const batch=await tx.batch.create({data:{productId:product.id,batchNumber:d.batchNumber,expiryDate:d.expiryDate?new Date(d.expiryDate):null,purchasePrice:d.purchasePrice,sellingPrice:d.sellingPrice,quantity:d.quantity}});await tx.stockMovement.create({data:{productId:product.id,batchId:batch.id,type:'PURCHASE',quantity:d.quantity,reference:'Opening stock'}});return {...product,batches:[batch]}});await audit(req.user!.id,'CREATE','Product',result.id);res.status(201).json(result)}catch(e){res.status(409).json({error:'Could not create product. SKU, barcode or batch may already exist.'})}});
router.patch('/:id',allow('OWNER','MANAGER','INVENTORY'),async(req,res)=>{const p=z.object({name:z.string().min(2).optional(),genericName:z.string().optional(),manufacturer:z.string().optional(),category:z.string().optional(),reorderLevel:z.number().int().min(0).optional(),active:z.boolean().optional()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid product data'});try{const item=await prisma.product.update({where:{id:(req.params.id as string)},data:p.data});await audit(req.user!.id,'UPDATE','Product',item.id,p.data);res.json(item)}catch{res.status(404).json({error:'Product not found'})}});
router.post('/:id/batches',allow('OWNER','MANAGER','INVENTORY'),async(req,res)=>{const p=z.object({batchNumber:z.string().min(1),expiryDate:z.string().optional(),purchasePrice:z.number().nonnegative(),sellingPrice:z.number().nonnegative(),quantity:z.number().int().positive()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid batch data'});try{const b=await prisma.$transaction(async tx=>{const batch=await tx.batch.create({data:{productId:(req.params.id as string),...p.data,expiryDate:p.data.expiryDate?new Date(p.data.expiryDate):null}});await tx.stockMovement.create({data:{productId:(req.params.id as string),batchId:batch.id,type:'PURCHASE',quantity:p.data.quantity}});return batch});res.status(201).json(b)}catch{res.status(409).json({error:'Could not add batch. Check product and batch number.'})}});
export default router;
