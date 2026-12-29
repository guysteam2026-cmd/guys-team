import test from 'node:test';
import assert from 'node:assert/strict';
import {claimRanked,releaseRanked,hasRanked,seasonAt,rankedReady} from '../services/game-server/ranked.mjs';
import {LobbyState} from '../services/game-server/cursebound-lobby-state.mjs';
import {validResult} from '../services/game-server/cursebound-results.mjs';
test('one ranked reservation per authenticated account; old room cannot release new reservation',()=>{assert(claimRanked('abc','one'));assert(!claimRanked('abc','two'));releaseRanked('abc','two');assert(hasRanked('abc'));releaseRanked('abc','one');assert(claimRanked('abc','two'));releaseRanked('abc','one');assert(hasRanked('abc'));releaseRanked('abc','two');assert(!hasRanked('abc'));});
test('ranked season uses UTC month, independent of browser locale',()=>{assert.equal(seasonAt(new Date('2027-01-01T01:00:00+03:00')),'2026-12-01');});
test('ranked requires exactly two ready distinct players',()=>{const l=new LobbyState(true);l.join('a','a');l.ready('a',true);assert(!rankedReady(l));l.join('b','b');l.ready('a',true);l.ready('b',true);assert(rankedReady(l));l.select('b',2);assert(!rankedReady(l));});
test('ranked result validates pair and month; legacy casual remains accepted',()=>{const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';const p={p_match:a,p_map:'arena',p_winner:a,p_players:[a,b].map(player_id=>({player_id,slot:1,kos:0,deaths:0,score:0,forfeit:false}))};assert(validResult(p));assert(validResult({...p,p_mode:'casual',p_season:null}));assert(validResult({...p,p_mode:'ranked',p_season:'2027-01-01'}));assert(!validResult({...p,p_mode:'ranked',p_season:'2027-13-01'}));assert(!validResult({...p,p_mode:'casual',p_season:'2027-01-01'}));assert(!validResult({...p,p_players:[null,p.p_players[1]]}));});
