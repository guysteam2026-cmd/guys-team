import {notFound} from 'next/navigation';
import Platform from '../platform';
import {getGame} from '../catalog';
export default async function Page({params}:{params:Promise<{section?:string[]}>}){const {section=[]}=await params; const [root='',slug]=section; if(section.length>2||!['','games','play','rooms','tournaments','leaderboards','community','friends','profile','developer','store'].includes(root)|| (section.length===2&&(!['games','play'].includes(root)||!getGame(slug)))||(root==='play'&&!slug))notFound();return <Platform section={section.join('/')}/>}
