import test from 'node:test';
import assert from 'node:assert/strict';
import {inviteCode,invitePath,signInPath} from '../apps/web/app/cursebound-invite.mjs';
const prod='https://guys-team-web.netlify.app',preview='https://deploy-preview-1--guys-team-web.netlify.app';
test('room code preserves leading dash and case',()=>assert.equal(inviteCode(' -HpuCbMUl ',prod),'-HpuCbMUl'));
test('cross-origin known preview invite is accepted',()=>assert.equal(inviteCode(preview+invitePath('-A_bC'),prod),'-A_bC'));
test('same local origin invite accepted',()=>assert.equal(inviteCode('http://localhost:3000'+invitePath('abc'),'http://localhost:3000'),'abc'));
test('wrong origin, wrong game and invalid code rejected',()=>{for(const url of ['https://evil.test/play/cursebound?room=abc',prod+'/rooms?room=abc',prod+'/play/cursebound?room=a%20b',prod+'/play/cursebound?room=','https://guys-team-web.netlify.app.evil.test/play/cursebound?room=abc'])assert.equal(inviteCode(url,prod),null)});
test('login return path is constrained to valid room codes',()=>{assert.equal(signInPath('-abc'),'/profile?curseboundRoom=-abc');assert.equal(invitePath('https://evil.test'),null);assert.equal(signInPath('https://evil.test'),'/profile')});
