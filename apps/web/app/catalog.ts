export type Game = {id:string;name:string;category:string;categoryAr:string;emoji:string;description:string;descriptionAr:string;versions:{version:string;entry:string}[];activeVersion:string|null};
export const games:Game[] = [
 ...[
 ['flingverse','FLINGVERSE','Physics','فيزياء','🪐'],['cutline','CUTLINE','Duel','مبارزات','⚡'],['thalassar','THALASSAR','Strategy','استراتيجية','🌊'],['wildrot','WILDROT','Adventure','مغامرات','🌿'],['rivetmorph','RIVETMORPH','Adventure','مغامرات','⚙️'],['brainrot','DON’T DROP THE BRAINROT','Co-op','تعاون','🧩']
 ].map(([id,name,category,categoryAr,emoji])=>({id,name,category,categoryAr,emoji,description:'Game files have not been supplied.',descriptionAr:'لم تُرفق ملفات اللعبة الأصلية بعد.',versions:[],activeVersion:null})),
 {id:'cursebound',name:'CURSEBOUND — Lantern Rumble',category:'Fighting',categoryAr:'قتال',emoji:'🏮',description:'Ninja arena combat against bots or real players. Local solo progress; M5 online basic combat.',descriptionAr:'قتال نينجا ضد شخصيات آلية أو لاعبين حقيقيين. حفظ فردي محلي وقتال جماعي أساسي M5.',versions:[{version:'local-release',entry:(process.env.NEXT_PUBLIC_CURSEBOUND_URL||'http://localhost:8708/')}],activeVersion:'local-release'},
 {id:'player-test',name:'GUYS Player Test',category:'Demo',categoryAr:'تجربة',emoji:'🎯',description:'Original offline test game for the player integration. Not a production title.',descriptionAr:'لعبة اختبار فردية أصلية لتجربة المشغل، وليست لعبة تجارية.',versions:[{version:'1.0.0',entry:'/game-builds/player-test/1.0.0/index.html'},{version:'1.1.0',entry:'/game-builds/player-test/1.1.0/index.html'}],activeVersion:'1.1.0'}
];
export const getGame=(id:string)=>games.find(g=>g.id===id);
