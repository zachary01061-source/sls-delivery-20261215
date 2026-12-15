import {bankClasses} from './bank-access';
export const PREVIEW_STUDENT='学生体验';
export const trialStudents=['体验甲','体验乙'];
export const previewAccounts=[PREVIEW_STUDENT,...trialStudents];
export const previewAccountsJson=JSON.stringify(previewAccounts);
export const isPreviewStudent=name=>previewAccounts.includes(name);

export const mainClassExclusionsJson=JSON.stringify([...previewAccounts,...bankClasses.flatMap(group=>[...group.students,group.teacher])]);
