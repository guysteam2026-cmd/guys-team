import {test} from 'node:test';import assert from 'node:assert/strict';import {resultPayload} from '../services/game-server/competitive.mjs';
const match={phase:'finished',snapshot:()=>({players:[{id:'a',score:4},{id:'b',score:2}]})};const ids=new Map([['a','u1'],['b','u2']]);
test('finished authenticated result',()=>assert.deepEqual(resultPayload(match,ids,'m'),{p_match:'m',p_scores:[{player_id:'u1',score:4},{player_id:'u2',score:2}]}));
test('guest result excluded',()=>assert.equal(resultPayload(match,new Map(),'m'),null));
test('duplicate account excluded',()=>assert.equal(resultPayload(match,new Map([['a','u'],['b','u']]),'m'),null));
test('unfinished excluded',()=>assert.equal(resultPayload({...match,phase:'playing'},ids,'m'),null));
