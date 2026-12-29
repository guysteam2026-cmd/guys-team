import test from 'node:test';import assert from 'node:assert/strict';import {LobbyState} from '../services/game-server/cursebound-lobby-state.mjs';import {Combat} from '../services/game-server/cursebound-combat.mjs';
const lobby=()=>{const l=new LobbyState();l.join('a','u1');l.join('b','u2');return l;};
test('only host selects allowed map',()=>{const l=lobby();assert.equal(l.selectMap('b','river'),false);assert.equal(l.selectMap('a','invalid'),false);assert.equal(l.selectMap('a','river'),true);assert.equal(l.snapshot().map,'river');});
test('map change invalidates all readiness',()=>{const l=lobby();l.ready('a',true);l.ready('b',true);l.selectMap('a','garden');assert.equal(l.prepare('a'),false);assert.ok(l.snapshot().players.every(p=>!p.ready));});
test('prepared match freezes selections',()=>{const l=lobby();l.ready('a',true);l.ready('b',true);assert.ok(l.prepare('a'));assert.equal(l.selectMap('a','river'),false);assert.equal(l.select('a',2),false);});
test('combat carries selected map and fighter slots',()=>{const c=new Combat(['a','b'],{map:'roofs',slots:{a:4,b:2}});assert.equal(c.snapshot().map,'roofs');assert.equal(c.snapshot().bounds,5);assert.deepEqual(c.snapshot().players.map(p=>p.slot),[4,2]);});
test('map boundaries enforced by server',()=>{const c=new Combat(['a','b'],{map:'river'});for(let i=0;i<100;i++){c.input('a',{seq:i,x:1,z:0,jump:false,attack:false,guard:false});c.step();}assert.equal(c.players.get('a').x,6);});
test('new member invalidates readiness',()=>{const l=lobby();l.ready('a',true);l.join('c','u3');assert.equal(l.players.get('a').ready,false);});
