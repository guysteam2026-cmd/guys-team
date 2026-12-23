import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateConfig} from '../scripts/check-release.mjs';
const good={NEXT_PUBLIC_SUPABASE_URL:'https://project.supabase.co',SUPABASE_URL:'https://project.supabase.co',NEXT_PUBLIC_GAME_SERVER_URL:'wss://games.test.org',NEXT_PUBLIC_SUPABASE_ANON_KEY:'public-test',SUPABASE_SERVICE_ROLE_KEY:'private-test'};
test('release config accepts secure distinct settings',()=>assert.deepEqual(validateConfig(good),[]));
test('release config rejects missing settings',()=>assert.equal(validateConfig({}).length,5));
test('release config rejects insecure websocket',()=>assert.ok(validateConfig({...good,NEXT_PUBLIC_GAME_SERVER_URL:'ws://games.test.org'}).length));
test('release config rejects exposed server key',()=>assert.ok(validateConfig({...good,NEXT_PUBLIC_SUPABASE_ANON_KEY:good.SUPABASE_SERVICE_ROLE_KEY}).length));
test('release config rejects mismatched database projects',()=>assert.ok(validateConfig({...good,SUPABASE_URL:'https://other.supabase.co'}).length));
