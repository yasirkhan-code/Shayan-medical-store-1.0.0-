import {Router} from 'express';import {z} from 'zod';import {prisma} from '../db.js';import {audit} from '../services/audit.js';import {allow} from '../middleware/auth.js';
const router=Router();
router.get('/expenses',async(_req,res)=>res.json(await prisma.expense.findMany({orderBy:{expenseDate:'desc'},take:200})));
router.post('/expenses',allow('OWNER','MANAGER'),async(req,res)=>{const p=z.object({title:z.string().min(2),category:z.string().min(2),amount:z.number().positive(),note:z.string().optional(),expenseDate:z.string().optional()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid expense data'});res.status(201).json(await prisma.expense.create({data:{...p.data,expenseDate:p.data.expenseDate?new Date(p.data.expenseDate):new Date()}}))});
router.delete('/expenses/:id',allow('OWNER','MANAGER'),async(req,res)=>{const x=await prisma.expense.findUnique({where:{id:(req.params.id as string)}});if(!x)return res.status(404).json({error:'Expense not found'});await prisma.expense.delete({where:{id:x.id}});await audit(req.user!.id,'DELETE','Expense',x.id);res.json({ok:true})});
router.get('/dashboard', async (_req, res) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const month = new Date(now.getFullYear(), now.getMonth(), 1);
  const [todaySales, monthSales, expenses, products, batches, customers, monthItems] = await Promise.all([
    prisma.sale.aggregate({ where: { createdAt: { gte: start }, status: 'COMPLETED' }, _sum: { total: true, paid: true } }),
    prisma.sale.aggregate({ where: { createdAt: { gte: month }, status: 'COMPLETED' }, _sum: { total: true, paid: true } }),
    prisma.expense.aggregate({ where: { expenseDate: { gte: month } }, _sum: { amount: true } }),
    prisma.product.findMany({ where: { active: true }, select: { id: true, name: true, reorderLevel: true, batches: { select: { quantity: true } } } }),
    prisma.batch.findMany({ where: { quantity: { gt: 0 } }, select: { expiryDate: true } }),
    prisma.customer.findMany({ include: { ledgerEntries: true } }),
    prisma.saleItem.findMany({ where: { sale: { createdAt: { gte: month }, status: 'COMPLETED' } }, select: { lineTotal: true, unitCost: true, quantity: true } })
  ]);
  const lowStock = products.map(product => ({
    id: product.id, name: product.name, qty: product.batches.reduce((sum, batch) => sum + batch.quantity, 0), reorderLevel: product.reorderLevel
  })).filter(product => product.qty <= product.reorderLevel);
  const due = customers.reduce((sum, customer) => sum + Number(customer.openingBalance) + customer.ledgerEntries.reduce(
    (balance, entry) => balance + (entry.note === 'Opening balance' ? 0 : entry.type === 'CREDIT' ? Number(entry.amount) : -Number(entry.amount)), 0
  ), 0);
  const grossProfit = monthItems.reduce((sum, item) => sum + Number(item.lineTotal) - Number(item.unitCost) * item.quantity, 0);
  res.json({
    todaySales: Number(todaySales._sum.total ?? 0), todayCollected: Number(todaySales._sum.paid ?? 0),
    monthSales: Number(monthSales._sum.total ?? 0), monthCollected: Number(monthSales._sum.paid ?? 0),
    monthExpenses: Number(expenses._sum.amount ?? 0), grossProfit,
    estimatedNetProfit: grossProfit - Number(expenses._sum.amount ?? 0), productCount: products.length, lowStock, customerDue: due,
    expiredOrExpiring: batches.filter(batch => batch.expiryDate && batch.expiryDate <= new Date(Date.now() + 90 * 86400000)).length
  });
});
router.get('/reports/profit-loss',allow('OWNER','MANAGER'),async(req,res)=>{const from=req.query.from?new Date(String(req.query.from)):new Date(new Date().getFullYear(),new Date().getMonth(),1);const to=req.query.to?new Date(String(req.query.to)):new Date();const [items,expenses]=await Promise.all([prisma.saleItem.findMany({where:{sale:{createdAt:{gte:from,lte:to},status:'COMPLETED'}}}),prisma.expense.aggregate({where:{expenseDate:{gte:from,lte:to}},_sum:{amount:true}})]);const revenue=items.reduce((s,i)=>s+Number(i.lineTotal),0),cogs=items.reduce((s,i)=>s+Number(i.unitCost)*i.quantity,0),expenseTotal=Number(expenses._sum.amount??0);res.json({from,to,revenue,costOfGoodsSold:cogs,grossProfit:revenue-cogs,expenses:expenseTotal,netProfit:revenue-cogs-expenseTotal})});export default router;
