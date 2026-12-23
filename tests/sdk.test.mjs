import test from 'node:test';import assert from 'node:assert/strict';import {validateCall} from '../packages/game-sdk/host.js';
const call=(method,args={},session='s')=>({type:'GUYS_CALL',id:'1',session,method,args});
test('valid save',()=>assert.equal(validateCall(call('save.set',{key:'settings',value:{sound:true}}),'s').method,'save.set'));
test('wrong session',()=>assert.throws(()=>validateCall(call('save.get',{key:'x'},'bad'),'s')));
test('achievement writes denied',()=>assert.throws(()=>validateCall(call('achievements.unlock'),'s')));
test('invalid key',()=>assert.throws(()=>validateCall(call('save.get',{key:'../x'}),'s')));
test('oversized save',()=>assert.throws(()=>validateCall(call('save.set',{key:'x',value:'x'.repeat(17000)}),'s')));
test('unknown method',()=>assert.throws(()=>validateCall(call('admin'),'s')));
