import { env } from 'cloudflare:workers';
import { classroom } from '../../../lib/classroom';
import { isWeeklyNotesRequest, weeklyNotesRoute } from '../../../lib/weekly-notes-route';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>isWeeklyNotesRequest(request)?weeklyNotesRoute(request,env):classroom(request,env);
export const POST=GET;
export const PUT=(request:Request)=>isWeeklyNotesRequest(request)?weeklyNotesRoute(request,env):Response.json({error:'请求方式无效。'},{status:405,headers:{'Cache-Control':'private, no-store'}});
