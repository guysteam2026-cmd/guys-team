import test from 'node:test';import assert from 'node:assert/strict';import {validPeer,validRoom} from '../apps/web/app/social-validation.mjs';
const a='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
test('valid peer',()=>assert.equal(validPeer(a,b),true));
test('reject self',()=>assert.equal(validPeer(a,a.toUpperCase()),false));
test('reject malformed peer',()=>assert.equal(validPeer('bad',a),false));
test('valid room',()=>assert.equal(validRoom('Ab_12-3'),true));
test('reject URL and oversized code',()=>{assert.equal(validRoom('https://example.com'),false);assert.equal(validRoom('a'.repeat(81)),false);});
