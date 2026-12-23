import test from 'node:test';import assert from 'node:assert/strict';import {LobbyState} from '../services/game-server/cursebound-lobby-state.mjs';
const two=()=>{const l=new LobbyState();l.join('a','u1');l.join('b','u2');return l;};
test('duplicate account rejected',()=>{const l=two();assert.throws(()=>l.join('c','u1'));});
test('capacity four',()=>{const l=two();l.join('c','u3');l.join('d','u4');assert.throws(()=>l.join('e','u5'));});
test('only host can prepare, all ready',()=>{const l=two();assert.equal(l.prepare('a'),false);l.ready('a',true);l.ready('b',true);assert.equal(l.prepare('b'),false);assert.equal(l.prepare('a'),true);assert.throws(()=>l.join('c','u3'));});
test('selection validates and resets ready',()=>{const l=two();l.ready('a',true);assert.equal(l.select('a',9),false);assert.equal(l.select('a',2),true);assert.equal(l.players.get('a').ready,false);});
test('host migration and reset',()=>{const l=two();l.ready('a',true);l.ready('b',true);l.prepare('a');l.leave('a');assert.equal(l.host,'b');assert.equal(l.phase,'waiting');assert.equal(l.players.get('b').ready,false);});
test('snapshot excludes account ids',()=>{assert.equal(JSON.stringify(two().snapshot()).includes('u1'),false);});
test('invalid ready and unknown member',()=>{const l=two();assert.equal(l.ready('a','true'),false);assert.equal(l.select('x',1),false);});
