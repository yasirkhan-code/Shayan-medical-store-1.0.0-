import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';

declare global { namespace Express { interface Request { user?: { id:string; role:string; name:string } } } }
export async function authenticate(req:Request,res:Response,next:NextFunction) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i,'');
    if (!token) return res.status(401).json({error:'Authentication required'});
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not configured');
    const payload = jwt.verify(token,secret) as {sub:string;aud?:string};
    if (payload.aud) return res.status(401).json({error:'Staff session required'});
    const user = await prisma.user.findUnique({where:{id:payload.sub},select:{id:true,name:true,role:true,active:true}});
    if (!user || !user.active) return res.status(401).json({error:'Account unavailable'});
    req.user = {id:user.id,name:user.name,role:user.role}; next();
  } catch { return res.status(401).json({error:'Invalid or expired session'}); }
}
export function allow(...roles:string[]) { return (req:Request,res:Response,next:NextFunction) => roles.includes(req.user?.role ?? '') ? next() : res.status(403).json({error:'Insufficient permissions'}); }
