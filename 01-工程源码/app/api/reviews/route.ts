import {env} from 'cloudflare:workers';
import {reviews} from '../../../lib/reviews';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>reviews(request,env);
export const POST=GET;
