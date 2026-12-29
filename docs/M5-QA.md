# CURSEBOUND M5 QA — local candidate
- 79/79 Node tests passed (67 M4 + 12 M5).
- Next.js 15.5.31 production build passes (compile, lint/type check, pages).
- Real Colyseus WebSocket script: 2 and 4 authenticated test identities, mandatory M5 protocol, loading barrier, slots and map, authoritative movement, jump, guarded attack/damage, winner after departure.
- Browser fixture: two independent Chromium contexts load native GLB garden and Farqa/Mawja; two real WebSocket sessions under test-only auth. Keyboard movement and jump and click/basic attack path are verified by server snapshots. Both receive same coordinates; no page exceptions. Screenshots and result included.
- Full Next.js UI browser smoke passed: two distinct locally mocked accounts on /play/cursebound create/join a private room, select map and fighters, ready/prepare, both receive Engine connected, Match running and two original fighter chips. The match UI was compacted after this smoke to keep the game above the fold.
- The browser uses software WebGL at low tier. No FPS guarantee or real-device performance is inferred. The full production authentication path is not tested; local identity mocks do not represent production credentials.
- Build host Node 24.24.0; project still pins Node 22. Run npm ci/test/build in Node 22 on target. No lockfile or dependencies changed.
- Original bundle unchanged and standalone solo behavior retained by separate online entry.
- Limits: original full game simulation is not moved to server; static bounded arena, basic M4 damage, no dash, advanced skills, dynamic destructibles, native hazards, original combat rules, ranked result or cloud save. No production push/deploy performed.
- To reproduce: run npm ci, npm test, node scripts/test-cursebound-m5-network.mjs, npm run build.
  Browser fixture: node tests/fixtures/m5-local.mjs, game server with local mock auth endpoint http://127.0.0.1:54321 and test-only service key, static game server on localhost:8708; then CHROMIUM=/path/to/chromium python tests/fixtures/m5-browser.py (Python Playwright required).
