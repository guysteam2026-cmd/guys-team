// Extract the user-supplied engine's pure simulation, excluding browser, profile, audio and rendering code.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const src=readFileSync(new URL('../games/cursebound/assets/index-mM9nACsS.js',import.meta.url),'utf8');
// Both digests identify the same original code, differing only by line endings.
if(!['15869c21bc37f4149b2ece4cbc375759a0179c7a77f8511492e694a8c24e0dce','151886ca5e146b48b6840325f39cb6deeafb0ce340b3b64562ff98710f4395a3'].includes(createHash('sha256').update(src).digest('hex')))throw Error('Original bundle changed; review extraction');
function part(a,b){const start=src.indexOf(a),end=src.indexOf(b,start);if(start<0||end<0)throw Error('Missing extraction anchor');return src.slice(start,end);}
const code='// Generated from the supplied CURSEBOUND bundle; pure gameplay only.\nvar '+part('it=1/60,at=',',ut=new Map')+';\nvar '+part('Et={half:19,solids:',';Hr.map(e=>e.id)')+';\n'+part('var Si=12.5',',to=new URL(`icons-')+';\nexport {eo as Match, Qa as World, Hr as kits, Nt as maps, T as states, lt as phases, E as events, at as command, Rt as actions};\n';
writeFileSync(new URL('../games/cursebound/engine/original-sim.mjs',import.meta.url),code);
