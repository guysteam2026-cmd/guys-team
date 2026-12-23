import test from 'node:test';import assert from 'node:assert/strict';import {Combat} from '../services/game-server/cursebound-combat.mjs';
const input=(seq,x=0,extra={})=>({seq,x,z:0,guard:false,jump:false,attack:false,...extra});
test('reject invalid and replayed inputs',()=>{const c=new Combat(['a','b']);assert(!c.input('a',input(0,Infinity)));assert(c.input('a',input(0)));assert(!c.input('a',input(0)));assert(!c.input('x',input(1)));});
test('movement stops after stale input',()=>{const c=new Combat(['a','b']);c.input('a',input(0,1));for(let i=0;i<30;i++)c.step();assert(c.players.get('a').x>3);assert(c.players.get('a').x<5);});
test('jump returns to ground',()=>{const c=new Combat(['a','b']);c.input('a',input(0,0,{jump:true}));c.step();assert(c.players.get('a').y>0);for(let i=0;i<40;i++)c.step();assert.equal(c.players.get('a').y,0);});
test('server damage and guard, cooldown',()=>{const c=new Combat(['a','b']);c.players.get('b').x=2;c.input('b',input(0,0,{guard:true}));c.input('a',input(0,0,{attack:true,hp:999}));c.step();assert.equal(c.players.get('b').hp,96);c.input('a',input(1,0,{attack:true}));c.step();assert.equal(c.players.get('b').hp,96);});
test('out of range misses',()=>{const c=new Combat(['a','b']);c.input('a',input(0,0,{attack:true}));c.step();assert.equal(c.players.get('b').hp,100);});
test('departure finishes match',()=>{const c=new Combat(['a','b']);c.leave('b');c.step();assert.equal(c.winner,'a');assert.equal(c.phase,'finished');});
test('disconnect clears input and blocks new input until reconnect',()=>{const c=new Combat(['a','b']);c.input('a',input(0,1,{attack:true}));c.connection('a',false);c.step();assert.equal(c.players.get('a').x,3);assert(!c.input('a',input(1)));assert.equal(c.snapshot().players[0].connected,false);c.connection('a',true);assert(c.input('a',input(1,1)));c.step();assert(c.players.get('a').x>3);});
test('reject negative and unsafe sequence numbers',()=>{const c=new Combat(['a','b']);assert(!c.input('a',input(-1)));assert(!c.input('a',input(Number.MAX_SAFE_INTEGER+1)));assert(c.input('a',input(0)));});

test('finished match snapshot remains immutable on departure',()=>{const c=new Combat(['a','b']);c.leave('b');c.step();const before=c.snapshot();c.leave('a');assert.deepEqual(c.snapshot(),before);});
