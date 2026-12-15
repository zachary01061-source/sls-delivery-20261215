import {classroomRecordAccount} from './classroom';
import {classVocabularyStudent} from './vocab-assignments';
import {mainClassExclusionsJson} from './preview-student';
import {handleWeeklyNotes} from './weekly-notes.mjs';

const classId='25-17';
const reply=(error,status)=>Response.json({error},{status,headers:{
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'
}});

export function isWeeklyNotesRequest(request){
  const path=new URL(request.url).pathname;
  return path==='/api/weekly-notes'||path.startsWith('/api/weekly-notes/');
}

export async function weeklyNotesRoute(request,env){
  try{
    if(!['GET','POST','PUT'].includes(request.method))return reply('请求方式无效。',405);
    if(request.method!=='GET'){
      const origin=request.headers.get('Origin');
      if(request.headers.get('Sec-Fetch-Site')==='cross-site')return reply('请求来源无效。',403);
      if(origin){
        const allowedOrigins=new Set([new URL(request.url).origin,'https://sls2517growth.b-cdn.net','https://sls-zac-class2517.nicecream33.chatgpt.site']);
        try{if(!allowedOrigins.has(new URL(origin).origin))return reply('请求来源无效。',403);}
        catch{return reply('请求来源无效。',403);}
      }
    }
    // The existing classroom session check also rejects a stale account-bound tab.
    const session=await classroomRecordAccount(request,env);
    if(!session.ok)return session;
    const user=await session.json(),teacher=user.name==='zac',db=env.DB;
    if(!teacher&&(user.role!=='student'||!await classVocabularyStudent(db,user.name)))
      return reply('每周错题笔记仅供 25-17 班师生使用。',403);
    if(request.method!=='GET'&&request.headers.has('Sec-Fetch-Mode')&&!request.headers.has('X-SLS-Page-Account'))
      return reply('请刷新页面，以确认当前作答账号。',428);
    const result=await handleWeeklyNotes(request,{
      db,classId,
      actor:{id:user.name,name:user.name,role:teacher?'teacher':'student',classId,canAssign:teacher,canReview:teacher},
      roster:async()=>{
        const {results}=await db.prepare('SELECT name FROM student_accounts WHERE name NOT IN (SELECT value FROM json_each(?)) ORDER BY position')
          .bind(mainClassExclusionsJson).all();
        return results.map(({name})=>({id:name,name}));
      }
    });
    const headers=new Headers(result.headers);
    const pageAccount=session.headers.get('X-SLS-Page-Account');
    if(pageAccount)headers.set('X-SLS-Page-Account',pageAccount);
    headers.set('Cache-Control','private, no-store');headers.set('Vary','Cookie');
    return new Response(result.body,{status:result.status,headers});
  }catch{
    return reply('每周错题笔记暂时无法读取，请稍后重试。',503);
  }
}
