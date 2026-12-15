import {env} from 'cloudflare:workers';
import {classMcp} from '../../lib/class-mcp';
export const dynamic='force-dynamic';
export const POST=(req:Request)=>classMcp(req,env);
