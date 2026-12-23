import test from 'node:test';import assert from 'node:assert/strict';import {Match} from '../services/game-server/match.mjs';
function setup(){let now=0;const m=new Match(()=>now);m.add('a');m.add('b');return {m,time:v=>now=v};}
test('requires two players',()=>{const m=new Match();m.add('a');assert.equal(m.start(),false);});
test('server scores only current target once',()=>{const {m}=setup();m.start();const id=m.target.id;assert.equal(m.hit('a',id),true);assert.equal(m.hit('b',id),false);assert.equal(m.players.get('a').score,1);});
test('rejects unknown and disconnected players',()=>{const {m}=setup();m.start();m.connection('a',false);assert.equal(m.hit('a',m.target.id),false);assert.equal(m.hit('x',m.target.id),false);});
test('rate limits repeated hits',()=>{const {m,time}=setup();m.start();m.hit('a',m.target.id);assert.equal(m.hit('a',m.target.id),false);time(250);assert.equal(m.hit('a',m.target.id),true);});
test('deadline and winner',()=>{const {m,time}=setup();m.start();m.hit('a',m.target.id);time(30000);assert.equal(m.hit('b',m.target.id),false);assert.equal(m.winner,'a');});
test('reconnection retains score',()=>{const {m}=setup();m.start();m.hit('a',m.target.id);m.connection('a',false);m.connection('a',true);assert.equal(m.players.get('a').score,1);});
