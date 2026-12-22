import { isIP } from 'node:net';
import { createApp } from '../server.mjs';

import { options } from '../lib/hosting.mjs';
export { options };

export function makeHandler(env,initialize=createApp) {
  let pending;
  return async (req,res)=>{
    try {
      pending ??= initialize(options(env)).catch(error=>{ pending=undefined; throw error; });
      const {handle}=await pending;
      const ip=req.headers['x-vercel-forwarded-for']?.split(',')[0].trim();
      req.clientIp=isIP(ip)?ip:'unknown';
      await handle(req,res);
    } catch {
      if (!res.headersSent) res.writeHead(503,{'Cache-Control':'no-store'});
      res.end('Service temporarily unavailable.');
    }
  };
}

export default makeHandler(process.env);
