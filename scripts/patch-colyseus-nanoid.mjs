// Colyseus 0.16.26 imports nanoid v2 as a default. The patched v3
// release exposes a named export. Keep the old wire protocol, adapting
// only the import; fail closed if the upstream source changes.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);
const root=dirname(dirname(require.resolve('@colyseus/core')));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
if(pkg.version!=='0.16.26')throw Error('Review Colyseus compatibility patch for '+pkg.version);
const patch=(name,old,next)=>{
 const file=join(root,'build','utils',name),src=readFileSync(file,'utf8');
 if(src.includes(next)&&!src.includes(old))return;
 if(src.split(old).length!==2)throw Error('Unexpected Colyseus source: '+name);
 writeFileSync(file,src.replace(old,next));
};
patch('Utils.mjs','import nanoid from "nanoid";','import { nanoid } from "nanoid";');
patch('Utils.js','(0, import_nanoid.default)(length)','(0, import_nanoid.nanoid)(length)');
