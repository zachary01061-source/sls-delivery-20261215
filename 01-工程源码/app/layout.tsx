import type { Metadata } from 'next';
export const metadata:Metadata={title:'SLS 学生个人成长',description:'育木成林 爱国荣校。雅思训练、学习记录与个人成长档案。',icons:{icon:'/favicon.svg?v=20261125-identity'},robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>{children}</body></html>}
