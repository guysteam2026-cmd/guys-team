import test from 'node:test';import assert from 'node:assert/strict';
import {MessageBudget,validHit,validToken} from '../services/game-server/security.mjs';
import {Match} from '../services/game-server/match.mjs';
test('budget rejects burst beyond capacity',()=>{const b=new MessageBudget({capacity:2,now:()=>0});assert.equal(b.allow(),true);assert.equal(b.allow(),true);assert.equal(b.allow(),false)});
test('budget replenishes with elapsed time',()=>{let t=0;const b=new MessageBudget({capacity:1,perSecond:2,now:()=>t});b.allow();t=499;assert.equal(b.allow(),false);t=500;assert.equal(b.allow(),true)});
test('budgets are independent',()=>{const a=new MessageBudget({capacity:1}),b=new MessageBudget({capacity:1});a.allow();assert.equal(a.allow(),false);assert.equal(b.allow(),true)});
test('hit payload rejects malformed values',()=>{for(const x of [null,{}, {target:-1},{target:1.2},{target:'1'}])assert.equal(validHit(x),false);assert.equal(validHit({target:1}),true)});
test('token length and type bounded',()=>{for(const x of [null,{},'', 'x'.repeat(8193)])assert.equal(validToken(x),false);assert.equal(validToken('abc'),true)});
test('duplicate session cannot reset score',()=>{const m=new Match();m.add('a');assert.throws(()=>m.add('a'));assert.equal(m.players.size,1)});
