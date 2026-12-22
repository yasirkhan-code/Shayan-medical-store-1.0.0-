import {Router} from 'express';
import {z} from 'zod';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {prisma} from '../db.js';
import {allow} from '../middleware/auth.js';
const router=Router();
router.use(allow('OWNER','MANAGER','CASHIER'));
router.get('/',async(_req,res)=>res.json(await prisma.sale.findMany({include:{items:{include:{product:true,batch:true}},customer:true,user:{select:{name:true}}},orderBy:{createdAt:'desc'},take:100})));
const money=z.number().finite().nonnegative().max(9999999999).refine(n=>Math.abs(n*100-Math.round(n*100))<0.00001,'Use at most two decimal places');
const schema=z.object({customerId:z.string().min(1).optional(),discount:money.default(0),paid:money,items:z.array(z.object({productId:z.string().min(1),batchId:z.string().min(1),quantity:z.number().int().positive().max(100000)})).min(1).max(200)});
router.post('/',async(req,res)=>{
 const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Invalid sale data'});
 const d=parsed.data;
 if(new Set(d.items.map(i=>i.batchId)).size!==d.items.length)return res.status(400).json({error:'Duplicate batch in bill'});
 try {
  const sale=await prisma.$transaction(async tx=>{
   const lines=[];let subtotal=new Prisma.Decimal(0);
   for(const item of d.items){
    const batch=await tx.batch.findFirst({where:{id:item.batchId,productId:item.productId,product:{active:true}}});
    if(!batch||batch.quantity<item.quantity)throw new Error('INSUFFICIENT_STOCK');
    if(batch.expiryDate&&batch.expiryDate<=new Date())throw new Error('EXPIRED_BATCH');
    const lineTotal=batch.sellingPrice.mul(item.quantity);subtotal=subtotal.add(lineTotal);lines.push({item,batch,lineTotal});
   }
   const discount=new Prisma.Decimal(d.discount),paid=new Prisma.Decimal(d.paid);
   if(discount.gt(subtotal))throw new Error('INVALID_DISCOUNT');
   const total=subtotal.sub(discount);if(paid.gt(total))throw new Error('OVERPAYMENT');
   if(paid.lt(total)&&!d.customerId)throw new Error('CUSTOMER_REQUIRED_FOR_CREDIT');
   if(d.customerId&&!await tx.customer.findUnique({where:{id:d.customerId}}))throw new Error('CUSTOMER_NOT_FOUND');
   // Conditional updates prevent overselling even when two tills submit together.
   for(const {item,batch} of lines){const result=await tx.batch.updateMany({where:{id:batch.id,quantity:{gte:item.quantity},OR:[{expiryDate:null},{expiryDate:{gt:new Date()}}]},data:{quantity:{decrement:item.quantity}}});if(result.count!==1)throw new Error('INSUFFICIENT_STOCK');}
   const invoiceNo=`SMS-${randomUUID()}`;
   const created=await tx.sale.create({data:{invoiceNo,customerId:d.customerId,userId:req.user!.id,subtotal,discount,total,paid,due:total.sub(paid),items:{create:lines.map(({item,batch,lineTotal})=>({productId:item.productId,batchId:batch.id,quantity:item.quantity,unitPrice:batch.sellingPrice,unitCost:batch.purchasePrice,lineTotal}))}}});
   for(const {item,batch} of lines)await tx.stockMovement.create({data:{productId:item.productId,batchId:batch.id,type:'SALE',quantity:-item.quantity,reference:invoiceNo}});
   if(total.gt(paid))await tx.ledgerEntry.create({data:{customerId:d.customerId!,type:'CREDIT',amount:total.sub(paid),note:`Invoice ${invoiceNo}`,saleId:created.id}});
   await tx.auditLog.create({data:{userId:req.user!.id,action:'CREATE',entity:'Sale',entityId:created.id,metadata:{invoiceNo,total:total.toString()}}});
   return created;
  });res.status(201).json(sale);
 }catch(e){const errors:Record<string,string>={INSUFFICIENT_STOCK:'Not enough stock in selected batch',EXPIRED_BATCH:'Expired batch cannot be sold',OVERPAYMENT:'Paid amount cannot exceed invoice total',INVALID_DISCOUNT:'Discount cannot exceed subtotal',CUSTOMER_NOT_FOUND:'Customer not found',CUSTOMER_REQUIRED_FOR_CREDIT:'Select a customer for credit sales'};res.status(400).json({error:errors[e instanceof Error?e.message:'']??'Sale could not be completed'});}
});
export default router;
