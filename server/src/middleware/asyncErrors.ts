import type {Router, RequestHandler} from 'express';
// Express 4 does not automatically forward rejected async handlers.
export function forwardAsyncErrors(router:Router):void {
 for(const layer of (router as any).stack??[]){
  if(!layer.route)continue;
  for(const entry of layer.route.stack){
   const original=entry.handle as RequestHandler;
   if(original.length===4)continue;
   entry.handle=function(req:any,res:any,next:any){try{Promise.resolve(original(req,res,next)).catch(next)}catch(err){next(err)}};
  }
 }
}
