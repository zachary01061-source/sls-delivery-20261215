import {env} from 'cloudflare:workers';
import {marking} from '../../../../lib/marking';
import {runMarking} from '../../../../lib/marking-provider';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>marking(request,env,runMarking);
export const POST=GET;
