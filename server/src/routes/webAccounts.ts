import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {z} from 'zod';
import {prisma} from '../db.js';
const router=Router();
const credentials=z.object({email:z.string().trim().email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(12).max(72)});
function secret(){const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error('Authentication not configured');return s}
function session(u:{id:string;name:string;email:string}){return {user:u,token:jwt.sign({},secret(),{subject:u.id,audience:'web-customer',expiresIn:'8h'})}}
router.post('/signup',async(req,res)=>{const p=credentials.extend({name:z.string().trim().min(2).max(100)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Enter a name, valid email and password of 12–72 characters.'});secret();try{const u=await prisma.webAccount.create({data:{name:p.data.name,email:p.data.email,passwordHash:await bcrypt.hash(p.data.password,12)},select:{id:true,name:true,email:true}});return res.status(201).json(session(u))}catch(e:any){if(e?.code==='P2002')return res.status(409).json({error:'Email already registered'});throw e}});
router.post('/login',async(req,res)=>{const p=credentials.safeParse(req.body);if(!p.success)return res.status(400).json({error:'Enter a valid email and password'});const u=await prisma.webAccount.findUnique({where:{email:p.data.email}});if(!u||!(await bcrypt.compare(p.data.password,u.passwordHash)))return res.status(401).json({error:'Incorrect email or password'});return res.json(session({id:u.id,name:u.name,email:u.email}))});
router.get('/me',async(req,res)=>{try{const token=req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];if(!token)throw Error();const p=jwt.verify(token,secret(),{audience:'web-customer'}) as {sub:string};const u=await prisma.webAccount.findUnique({where:{id:p.sub},select:{id:true,name:true,email:true}});if(!u)throw Error();return res.json({user:u})}catch{return res.status(401).json({error:'Session expired'})}});
export default router;
