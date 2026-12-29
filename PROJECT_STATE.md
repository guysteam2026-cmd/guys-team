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
