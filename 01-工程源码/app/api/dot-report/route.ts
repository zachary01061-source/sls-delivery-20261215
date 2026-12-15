import {env} from 'cloudflare:workers';
import {staffReport} from '../../../lib/dot-report';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>staffReport(req,env);
export const POST=GET;
