import s12Students from '../private/class25s12-students.json';
// These accounts use the existing portal. Membership limits the supervisor's reports.
export const bankStudents = '示例学员01 示例学员02 示例学员03 示例学员04 示例学员05 示例学员06 示例学员07 示例学员08 示例学员09 示例学员10 示例学员11 示例学员12 示例学员13 示例学员14 示例学员15 示例学员16 示例学员17 示例学员18 示例学员19 示例学员20 示例学员21 示例学员22 示例学员23 示例学员24 示例学员25 示例学员26 示例学员27 示例学员28 示例学员29'.split(' ');
export const bankStudentsJson = JSON.stringify(bankStudents);
export const bankTeacher = '教学主管';
export const s12Teacher = '25-S1/2教务';
export const s12Bank = {scope:'25-s12',students:s12Students,teacher:s12Teacher};
const originalBank = {scope:'bank',students:bankStudents,teacher:bankTeacher};
export const bankClasses = [originalBank, s12Bank];
export const bankTeacherClass = name => bankClasses.find(group=>group.teacher===name);
export const bankStudentClass = name => bankClasses.find(group=>group.students.includes(name));
export const isBankStudent = name => Boolean(bankStudentClass(name));
