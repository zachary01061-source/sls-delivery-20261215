import {validHomeworkKey} from '../portal/bank-destination.mjs';
const assignmentPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const bankRoute = /^(unit|writing|speaking)\/((?:section\/(?:intro|body1|body2|conclusion|overview|detail1|detail2)\/)?[a-zA-Z\d][a-zA-Z\d:_-]{0,150})$/;
const vocabularyRoute = /^zj-L\d{2}-\d{2}-(?:ce|ec)$/;

export function homeworkContext(url, remember) {
  const linked=url.searchParams.get('classAssignment');
  const period=url.searchParams.get('homework');
  const remote=!linked&&validHomeworkKey(period);
  if(!remote&&!assignmentPattern.test(linked||''))return null;
  let target = url.searchParams.get('classTarget');
  if (!target) {
    try { target = decodeURIComponent(url.hash.slice(1)); }
    catch { return null; }
  }
  const paper = /^\/reading\/(?:index\.html)?$/.test(url.pathname) && bankRoute.exec(target);
  const drill = /^\/reading\/(?:index\.html)?$/.test(url.pathname) && /^drill\/[a-z0-9-]{1,150}\/[^/?#\x00-\x1f]{1,60}$/u.test(target);
  const vocabulary = url.pathname === '/vocab/zhenjing.html' && vocabularyRoute.test(target);
  if (!paper && !drill && !vocabulary) return null;
  // The native exam changes its hash to #exam. Keep the selected unit through refresh
  // and distinguish it from a later exercise opened in the same tab.
  if (!url.searchParams.has('classTarget')) {
    url.searchParams.set('classTarget', target);
    remember?.(url);
  }
  const id=remote?'remote:'+period:linked;
  return {id,...(remote?{period}:{}), section:paper ? paper[1] : drill ? 'drill' : 'vocabulary', unitId:paper ? paper[2] : target};
}

export function matchesHomework(context, type, unitId) {
  return Boolean(context && context.unitId === unitId && (context.section === type ||
    (['unit','drill'].includes(context.section) && ['reading', 'listening'].includes(type))));
}

export function assignedAttempt(context, attempt) {
  if (!matchesHomework(context, attempt.type, attempt.unitId)) return attempt;
  if (['unit','drill'].includes(context.section) && (attempt.mode !== (context.section === 'drill' ? 'drill' : 'practice') || attempt.readingMockId ||
      attempt.listeningMockId || attempt.weeklyAssignmentWeek || attempt.trialDay)) return attempt;
  return context.period?{...attempt,homework:context.period}:{...attempt,classAssignmentId:context.id};
}

export function openedHomework() {
  return homeworkContext(new URL(location.href), url => history.replaceState(history.state, '', url));
}

export function leftHomework(context, url) {
  if (!context) return false;
  let route;
  try { route = decodeURIComponent(url.hash.slice(1)); }
  catch { route = ''; }
  if (route === (['vocabulary','drill'].includes(context.section) ? context.unitId : context.section+'/'+context.unitId)) return false;
  if (['unit','drill'].includes(context.section) && (route === 'exam' || /^(result|weekly-receipt)\/[a-z0-9-]+$/i.test(route))) return false;
  if(context.period)url.searchParams.delete('homework');
  url.searchParams.delete('classAssignment');
  url.searchParams.delete('classTarget');
  return true;
}
