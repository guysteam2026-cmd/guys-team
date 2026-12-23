import './style.css';
import type { Metadata } from 'next';
export const metadata: Metadata={title:'GUYS TEAM | Play. Compete. Connect.',description:'Independent gaming platform'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
