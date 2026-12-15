import { env } from 'cloudflare:workers';
import { media } from '../../../../lib/media';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>media(request,env);
export const HEAD=GET;
export const PUT=GET;
