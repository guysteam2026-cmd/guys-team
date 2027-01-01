# M12 — CURSEBOUND original multiplayer release candidate
- Baseline M5; solo original bundle SHA-256 unchanged: 15869c21bc37f4149b2ece4cbc375759a0179c7a77f8511492e694a8c24e0dce.
- M6: original 60 Hz simulation extracted deterministically from supplied bundle; server is authoritative for full original terrain/movement, 20 Hz snapshots with interpolation and bounded visual extrapolation; no full rollback or input replay prediction.
- M7/M8: seven original fighters, five maps, original actions/skills/guard/damage/combos/props/zones/projectiles/seals/respawn and FFA timer/scoring. Old M4/M5 room paths kept for compatibility.
- M9: server result outbox, retry and idempotent SQL RPC, own-account XP/stat display. Mock persistence tested; live database migration and persistence pending; durable hosting disk required.
- M10: original adaptive graphics, touch controls and bounded network/simulation timing; real-device performance and WAN/load not validated.
- M11: authenticated 2–4 player rooms, per-connection rate limits, strict input/sequence validation, load barrier, disconnect/reconnect grace, authoritative server results. Not a comprehensive penetration test.
- M12: local QA and release package. No deployment or commercial production approval.

## M12.1–M12.3 hotfix (2026-12-29)
- Dependency overrides nanoid 3.3.20 / PostCSS 8.5.35 / semver 7.8.6; Colyseus 0.16.26 import adapter is applied by npm postinstall in both ESM and CJS. No protocol bump.
- Clean npm ci and npm audit: zero reported vulnerabilities. 95 tests, network QA and production build passed locally.
- CURSEBOUND invitation opens the correct lobby, accepts entire invitation URLs and preserves dash/case; login returns to the invited room automatically. Arena test clearly separated.
- Two isolated browser sessions with mocked Supabase identity successfully followed invitation/sign-in/auto-join, prepared and loaded both original engines. Full local match and isolated result RPC previously passed.
- Live Supabase migration applied previously; no completed live match recorded as of last check. Live match with two actual accounts and Render durable outbox hosting remain acceptance gates.

## M13 release candidate — 2026-12-29
- M12 production acceptance reported by owner: two real accounts played and results saved. Existing database rows retained.
- Ranked is a separate authenticated public 1v1 queue (FIFO, not skill-banded); both ready starts duel, default map locked, no private rating. Account-level ranked reservation on a single server.
- Monthly UTC seasons, start 1000 MMR, Elo K=32, Bronze/Silver/Gold/Platinum/Diamond. Ranked ratings, own history, and old casual backfill via additive 007 migration; XP from existing result RPC, atomic idempotency. First three duels against same opponent per UTC day earn rating.
- Lobby friend invitation routes to CURSEBOUND and uses existing friend/block RPC; existing casual rooms serve as groups, no persistent general party service.
- 25s reconnect grace, reload-ready resend during loading, server-side input validation and rate limits. Original 3D assets unchanged.
- Local unit 99/99, SQL regression, legacy + ranked WebSocket acceptance, 12 rooms / 24 active sockets over 5.7 seconds (minimum 339 ticks, 113 snapshots); desktop/mobile browser mock reached both original engines in same ranked match. Browser leave click timed out under headless GPU emulation; server-side result persisted in separate socket test.
- No commercial release certification: WAN load, durable hosting outbox, distributed matchmaking/reservations, full penetration testing and live ranked result validation remain gates.

## M14.1 preview — 2026-12-30
- Baseline production M13 commit bd7d1b4; live M13 ranking/history aggregate still zero, so production acceptance remains pending. No production DB or hosting changes in this iteration.
- Added isolated protocol 14 skill queue and server-assigned private duel rooms. Server reads current monthly rating, uses 1000 for new players, fails closed on DB errors. Both players must qualify for widening bands (100–600 MMR, +100 every 15s). Closest eligible opponent for oldest waiting account. Queue carries unique per-entry reservations, no client-chosen rating; assigned match authenticates both users and rejects others. M13 FIFO remains available as compatibility path, not a mandatory skill queue.
- Cancel/requeue, 40s assignment deadline, 90s ready deadline, 180s client search timeout; aggregate health counters. Local-only single process, not global distributed matchmaking. Legacy direct matchmaking and malformed reservation abuse still require hardening before commercial acceptance.
- 102/102 unit tests (Node 22), actual local WebSocket protocol 14 with mock identity/rating/RPC, M12 and M13 network regressions, 24 sockets/12 rooms capacity smoke (5.3s), sandbox SQL and five full original combat simulations, production web build. No original engine assets modified. No real account or WAN test performed.

## M14.2 persistent parties preview — 2026-12-30
- Based on exact M14.1 GitHub tree. Production M13 ranked acceptance remains outstanding (zero ranked results on 2026-12-30); no production changes.
- Additive 008 SQL: private schema, RLS, no direct user table privileges, invoker public wrappers, authenticated private actions, one persistent party per account, oldest-member leadership, up to four members, accepted-friend invitations with 10-minute expiry, cooldown, decline/revoke, leave/kick/disband, independent readiness, block conflict isolation. Room links are service-only publications and expire after 30 minutes; old room disposal cannot clear a newer room.
- Bilingual party panel in community and CURSEBOUND lobby. Leader opens a private native-engine party room; server authenticates and checks current membership and block state at admission and rechecks roster before prepare. Existing casual and ranked paths remain compatible; party results are casual, not ranked. Membership changes after match start do not retroactively change active match results.
- Local Node 22: 102/102 unit, isolated party SQL allow/deny and lifecycle tests, actual local WebSocket native party room with isolated mock Auth/DB, legacy M12/M13/M14.1 network regression, 24 sockets/12 rooms ~5.4s, ranked SQL regression, five full engine simulations and production web build; npm audit reports 0 vulnerabilities. Original assets unchanged.
- Preview not commercial acceptance: no real-account browser test, no production migration 008, no Netlify or Render deployment. Private SQL schema must stay outside exposed API schemas. Party mutations use a deployment-wide transaction lock and polling, pending distributed queue/orchestration at M14.6. Roster checks occur on admission and match prepare, not every gameplay frame; room link expiry is fallback for crashed server. No party ranked/team matchmaking, tournament, spectator or replay implemented yet.

## M14.3 tournament preview — 2027-01-01
- Added four/eight-player free-entry CURSEBOUND single-elimination events, registration, withdrawal, owner cancellation/start before bracket, deterministic signup seeds, persistent bracket and champion. Page `/tournaments` is bilingual.
- Private fixture rooms require valid verified user token (protocol 14) and DB-assigned pair; assignment is serialized, only two players, fixed original Arena, both ready. Room code is shown only to assigned participants. No public or client result submission.
- New additive migration 009 uses private RLS-enabled tables, authenticated invoker API wrappers, service-only claim/release and atomic result advancement. Existing casual XP/history, no ranked MMR; retries use durable outbox with fixture/room binding and unique receipts. Draws replay; no advancement on cancelled loading.
- Local QA: 102 unit tests, 4/8-player SQL flows, native WebSocket fixture roster/duplicate room rejection/forfeit/outbox retry, M12/M13 skill/party regression and natural simulations, Next production build, npm audit zero. Mock API and PGlite, not live Supabase or browser acceptance.
- Preview limits: single-server room coordination, no automated no-show deadline, no running-event cancellation, account deletion/retention policy not finalized; an abandoned room after process crash or failed result needs operator reconciliation with durable outbox before release (never clear a pending result). No stakes, prizes, or paid registration. Staging multi-account browser test, migration advisors and live M13 ranked acceptance still required before production deployment.

## M14.6–M14.8 RC — 2027-01-01
- Owner skipped M14.4 spectator and M14.5 replay. M14.6 optional PostgreSQL-based worker registry, room routing, load-based private allocation, stable public matchmaking coordinator, global ranked leases and atomic handoff, heartbeat fencing, capacity/drain/readiness. Single-server compatible default. Cluster requires unique WSS endpoints and persistent outbox disks; no simulation migration or cross-worker queue sharding.
- M14.7 server-authoritative traffic defense: bounded auth, matchmaker body/concurrency and WebSocket payload, input sequence, per-client budgets, invalid-traffic closure, aggregate telemetry, immutable fsync outbox with retry and restart recovery. Not a comprehensive anti-bot/DDoS or commercial security certification.
- M14.8 automated local QA: 103 unit tests, isolated SQL including runtime grants/fencing, actual WebSocket tests across two independent game service processes with PostgreSQL-backed registry/lease RPC, outage fences both and does not persist fabricated result; outbox restarted with recovery, all M12–M14.3 regressions, five original simulations, Next build and npm audit zero. 16 rooms/32 sockets for 45 seconds, min 59.9 simulation updates/sec and 20 snapshots/sec, measured peak sampled p99 event loop delay 42 ms (local; not Render WAN capacity certification).
- Separate staged deployment planned; owner explicitly chose to keep live M13 intact until hosted real-account acceptance. Production Supabase had 2 full match results and zero ranked history rows at start of this update. Existing unrelated DB advisor warnings noted; no production migration applied. See docs/M14_RELEASE.md.

## M15 RC — integration foundation
Registry, SDK capability discovery, private artifact staging, separate-origin launcher, reviewed release selection, scoped cloud saves and admin publication. 14 additional original static releases downloaded privately and checked by HTTP asset hashes; no private game files committed. Only CURSEBOUND has a native online adapter. Runtime game playthroughs, public hosting and real account acceptance still pending. See docs/M15_INTEGRATION.md.

## M15.9 — private hosted game collection (2027-01-01)
- Netlify owner-only compiled game library deployed, 14 original games, 423 files. Existing production platform and Render unchanged. See `docs/M15.9_HOSTING.md` for pinned URLs, scope and device-test limitations.
- Opt-in M15 preview catalog links with narrowly scoped standalone shared-origin exception; default disabled. No SDK account bridge or cloud/multiplayer activation for these games. Local registry/unit suite: 113/113.
- Hosted titles load; Pixel Rift battle entry and AUTO confirmed. Twelve GPU-blocked and one boot pending; full real-device gameplay not accepted yet.
