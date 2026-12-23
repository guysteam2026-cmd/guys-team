# GUYS TEAM V1.0 RC1
## Windows
1. Install Node.js LTS. Run setup.cmd.
2. Create a Supabase project at https://supabase.com/dashboard.
3. In SQL Editor run infrastructure/database/001_accounts.sql once on a fresh project.
4. Copy apps/web/.env.example to apps/web/.env.local. Fill the project URL and public anon/publishable key only. Never use service_role.
5. In Authentication > URL Configuration set Site URL to http://localhost:3000 and allow redirect http://localhost:3000/profile. Enable email/password and email confirmation. For production configure the real HTTPS domain and SMTP.
6. Run start.cmd and visit http://localhost:3000/profile.
## Acceptance tests (manual, pending)
- Register two separate email accounts, confirm email, sign in and reload.
- Change display name and verify persistence; sign out and verify profile is hidden.
- Request password reset and verify the new password works.
- With each user's authenticated token, attempt to select/update the other user's profile via Supabase REST; no other user's row should be returned or changed. Anonymous requests must not read profiles.
- Run npm run build and test Arabic/English on mobile and desktop.
## Scope
Real Supabase client integration; no mock users. No NestJS API yet: account operations use Supabase directly with RLS. No games, multiplayer or production deployment. Dependency installation and live tests are pending.

## V0.3 — Game Library & Player
Browse /games, open /games/player-test and play /play/player-test. The original offline demo has two selectable builds. Existing named games remain unavailable until their actual files are supplied. /developer is a read-only catalog. To add a trusted build, put immutable files under public/game-builds/<id>/<version>/ and edit apps/web/app/catalog.ts; change activeVersion to publish or roll back, then rebuild. No upload API or authenticated admin is implemented. The iframe uses an opaque sandbox origin and checks message source, origin and version for readiness only. No credentials are passed. Production separate-origin hosting, database-backed publishing and SDK are deferred. Test both versions, search/filter, unknown routes, mobile, fullscreen, and account regression. Never treat readiness messages as authoritative scores.

## V0.4 — GUYS Game SDK
Apply `infrastructure/database/002_game_sdk.sql` after 001 in Supabase SQL Editor (once). Keep the existing .env.local. Run setup.cmd and start.cmd. Sign in, open /play/player-test, toggle Sound and save settings; reload to verify persistence. Guest mode does not save. The SDK package is a local npm workspace, not published to npm. See packages/game-sdk/README.md. Run `npm test` for protocol validation tests. Cloud saves are user-editable settings, never trusted competitive state. Achievement reads are supported; awards require a future trusted server. The session ID is an in-memory bridge identifier, not a server-issued authentication token. Production independent game origins and server-side quotas are deferred. No original game builds were supplied.

## V0.5 Multiplayer prototype
Run setup.cmd then start.cmd (Node 22 recommended). Open http://localhost:3000/rooms in two browser tabs. Quick Match joins a public room; Private room creates a room and its code can be shared with another tab using Join. Start when two players are present. Click the shared target for 30 seconds. Disconnect and use Reconnect within 15 seconds (same page only). Close both terminal windows to stop services. Health: http://localhost:2567/health. Run npm test for pure logic tests.
For LAN testing set NEXT_PUBLIC_GAME_SERVER_URL to ws://HOST_IP:2567 and restart Next; use host IP on both devices and allow the ports on a trusted network. Do not expose this prototype publicly: guest identities, no authentication, no persistent results, no distributed matchmaking, no production rate limits, no TLS. Targets are visible to clients and automated clicks remain possible. Colyseus dependencies and browser integration require installation and verification; npm registry was unavailable in the build environment.

## V0.6 Social setup
Run 003_social.sql in Supabase SQL Editor after 001 and 002 (once per database). Sign in with two separate accounts in separate browser profiles, open /community, copy player IDs, send and accept a request, send a message, invite using an existing arena room code, report a received message, then block and verify sending is rejected. Refresh polling is every 3 seconds; only latest 100 messages across conversations are loaded. Reports are stored for manual review by a trusted database administrator; no moderation dashboard yet. No presence, parties, voice, room chat, or authenticated arena membership yet. Room codes are shared manually and are not access-control credentials. Existing messages remain visible after blocking. SQL and browser integration not tested; do not deploy publicly yet.

## V0.7 Competitive preview
Run migration 004_competitive.sql after 001–003. In the terminal launching start.cmd set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server only; never NEXT_PUBLIC or committed). Use two distinct authenticated accounts in a room, finish the match, then visit /leaderboards. Guest or mixed rooms do not count. XP = 20 + score; points = 30 for sole winner, 15 for tied leaders, 5 otherwise. Level = 1 + floor(XP/100). These are provisional progression points, not skill rating. Results retry while room exists; no durable queue yet. Tournaments, seasons and achievement awards are pending. SQL, browser and network integration not tested. npm test runs 21 unit tests.

## V0.8 Studio and monetization preview
Apply 005_studio.sql after 001–004. A trusted SQL administrator grants access manually: `insert into public.studio_admins(user_id) values ('YOUR-AUTH-USER-UUID');`. Never grant this table to browser users. Sign in and visit /developer. Publish either registered local demo build; reopen /play/player-test to see the default version. Older builds remain selectable for testing. The audit table records publication changes. Test ordinary and anonymous accounts cannot publish or read metrics; test invalid version rejection and rollback. /store displays proposed SAR prices only; no checkout, entitlements, payment provider, ad network or subscription billing. No upload pipeline: only prepackaged trusted builds are registered. Metrics are platform totals, not per-game telemetry. SQL and browser integration remain unverified.

## V0.9 QA
Run `npm test` and `npm run build`. See `docs/RELEASE_GATE.md` for mandatory release checks. CI workflow is supplied but has not run in GitHub.

## V1.0 RC1
Staging candidate only. See docs/DEPLOYMENT.md and docs/RELEASE_GATE.md. Run npm run release:check to inspect outstanding release blockers.
