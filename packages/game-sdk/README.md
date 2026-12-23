# GUYS Game SDK 0.4
Bundle the workspace package into a game build. The player must register the game ID and version. The current host supports opaque sandboxed frames only.
```js
import {GuysSDK} from '@guys-team/game-sdk';
const sdk = await GuysSDK.initialize({gameId:'player-test',version:'1.1.0'});
const player = await sdk.auth.getPlayer();
if(player){await sdk.save.set('settings',{sound:true}); console.log(await sdk.save.get('settings')); console.log(await sdk.achievements.list());}
console.log(await sdk.session.get());
// sdk.dispose() when unmounting
```
No credentials are passed to games. Guest player is null. Saves require authentication and are limited to 16 KiB per value; database currently allows only player-test. Do not store secrets or trusted scores. Achievement writes and multiplayer are not available. The host validates source, opaque origin, session, method and save key; client-side rate limiting is not a production security boundary. Add server-side quotas and trusted result processing before public deployment.
