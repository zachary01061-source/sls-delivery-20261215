import {bankFetch as fetch} from '../portal/bank-session.mjs';
import {markingAudio} from './marking-audio.mjs';
const origin = 'https://sls-reading-zac.b-cdn.net';
export function originalMedia(src) {
  return /^(?:\/api\/guest\/cambridge\/media\/(?:audio|images)\/|\/media\/listening\/)/.test(src || '') ? origin + src : src;
}

function signIn(){
  const assignment=new URLSearchParams(location.search).get('classAssignment');
  if(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(assignment||'')){
    location.replace('/portal/?'+new URLSearchParams({classAssignment:assignment}));return;
  }
  if(/^\/speaking\/week(?:\.html)?\/?$/.test(location.pathname)){
    const source=new URLSearchParams(location.search),dest=new URLSearchParams({practice:'speaking'});
    if(/^\d{4}-\d{2}-\d{2}$/.test(source.get('trial')||''))dest.set('trial',source.get('trial'));
    if(/^[a-zA-Z0-9_-]{1,180}$/.test(source.get('attempt')||'')){
      dest.set('attempt',source.get('attempt'));
      if(/^\d+$/.test(source.get('entry')||''))dest.set('entry',source.get('entry'));
    }
    location.replace('/portal/index.html?'+dest);return;
  }
  const params=new URLSearchParams({practice:'bank'});
  const week=new URLSearchParams(location.search).get('assignmentWeek');
  if(/^\d{4}-\d{2}-\d{2}$/.test(week||''))params.set('assignmentWeek',week);
  location.replace('/portal/index.html?'+params+location.hash);
}
export async function requireAccount() {
  const response = await fetch('/api/me', {cache:'no-store'});
  if (response.status === 401 || response.status === 403) {
    signIn();
    throw Error('请先登录班级账号。');
  }
  if (!response.ok) throw Error('暂时无法读取班级账号，请刷新重试。');
  const data = await response.json();
  const account = data.user || data;
  if(account.scopedTeacher){location.replace('/portal/');throw Error('请从教师后台查看作答。');}
  if (!account.name) {
    signIn();
    throw Error('请先登录班级账号。');
  }
  return account;
}

async function verifyAccount(account) {
  const current = await requireAccount();
  if (current.name !== account.name || current.growthClass !== account.growthClass) {
    location.replace('/');
    throw Error('账号已切换，请重新打开学习平台。');
  }
}

export async function sendRecording(account, attemptId, blob) {
  await verifyAccount(account);
  const wav=await markingAudio(blob);
  await verifyAccount(account);
  const response = await fetch('/api/recordings/'+encodeURIComponent(attemptId), {
    method:'POST',
    headers:{'Content-Type':'audio/wav'},
    body:wav
  });
  if (!response.ok) {
    const detail=await response.json().catch(()=>({}));
    throw Object.assign(Error(detail.error||'上传失败'),{...detail,status:response.status});
  }
}

export async function sendAttempt(account, attempt) {
  await verifyAccount(account);
  const response = await fetch('/api/attempts', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...attempt, accountName:account.name})
  });
  if (!response.ok) {
    const data=await response.json().catch(()=>({}));
    throw Object.assign(Error(data.error || '成绩尚未同步。请检查网络后再次提交。'),{...data});
  }
  if (attempt.readingAssignment) return (await response.json()).attempt;
  if (attempt.type==='readingset') {
    const record=(await response.json()).attempt;
    if (record?.id!==attempt.id || record.type!=='readingset' || record.total!==40 ||
        !Number.isInteger(record.correct) || record.correct<0 || record.correct>40)
      throw Error('未收到完整的整卷成绩，请继续同步。');
    return record;
  }
}

export async function textbookResource(path, load) {
  const ids = path.replace(/^\/api\/(?:guest\/)?textbooks\/?/, '').split('/').filter(Boolean);
  if (!ids.length) return load('./data/books/index.json', '教材目录');
  if (ids[0] === 'tasks') {
    const tid = decodeURIComponent(ids[1] || '');
    const index = await load('./data/books/tasks.json', '教材任务');
    const file = index[tid];
    if (!file) throw Error('教材任务无对应章节。');
    const data = await load('./data/books/'+file+'.json', '教材章节');
    const task = (data.tasks || [data.task]).find(t => t?.id === tid);
    if (!task) throw Error('教材章节缺少该任务。');
    return {...data,task};
  }
  if (!ids.every(id=>/^[a-z\d-]+$/i.test(id))) throw Error('教材地址无效。');
  const file = ids[1] === 'sections' ? ids[0]+'/'+ids[2] : ids[0];
  return load('./data/books/'+file+'.json','练习材料');
}
