import { prisma } from '../db.js';
import { Prisma } from '@prisma/client';
export async function audit(userId:string, action:string, entity:string, entityId?:string, metadata?:unknown) {
  await prisma.auditLog.create({data:{userId,action,entity,entityId,metadata:metadata as Prisma.InputJsonValue|undefined}});
}
