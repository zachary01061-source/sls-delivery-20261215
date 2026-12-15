export const textbookRoutes = ['textbooks','textbook'];

export const isWritingTopicRoute = route => {
  const parts=String(route).replace(/^#/,'').split('/');
  return parts[0]==='writing'&&(!parts[1]||['topic','ideas'].includes(parts[1]))||
    ['textbook','textbooks'].includes(parts[0])&&['writing','ideas'].includes(parts[1]);
};

export function isTextbookRoute(route){
  return isWritingTopicRoute(route)||textbookRoutes.includes(String(route).replace(/^#/,'').split('/')[0]);
}
