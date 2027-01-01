const fallback=process.env.NEXT_PUBLIC_GAME_SERVER_URL||'ws://localhost:2567';
const cluster=process.env.NEXT_PUBLIC_GUYS_CLUSTER==='1';
const trusted=new Set([fallback,...(process.env.NEXT_PUBLIC_GUYS_SERVER_URLS||'').split(',').map(s=>s.trim()).filter(Boolean)]);
export async function gameEndpoint(kind:string,room?:string|null):Promise<string>{
 if(!cluster)return fallback;
 for(const bootstrap of trusted){try{const root=new URL(bootstrap);root.protocol=root.protocol==='wss:'?'https:':'http:';root.pathname='/route';root.searchParams.set('kind',kind);if(room)root.searchParams.set('room',room);
 const response=await fetch(root,{cache:'no-store',signal:AbortSignal.timeout(2500)});
 if(!response.ok)throw Error('Game server or room unavailable');
 const data=await response.json();if(typeof data.endpoint!=='string'||!trusted.has(data.endpoint))throw Error('Untrusted game server');
 const destination=new URL(data.endpoint);if(!['ws:','wss:'].includes(destination.protocol)||destination.username||destination.password||(typeof window!=='undefined'&&window.location.protocol==='https:'&&destination.protocol!=='wss:'))throw Error('Invalid game server');
 return data.endpoint;
 }catch{/* Try the next statically trusted bootstrap; never send account tokens to the route endpoint. */}}
 throw Error('Game server or room unavailable');
}
