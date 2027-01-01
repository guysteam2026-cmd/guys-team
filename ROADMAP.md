# GUYS TEAM / CURSEBOUND multiplayer
| Stage | Local implementation / acceptance |
|---|---|
| M1–M5 | Prior baseline preserved |
| M6 | Original physics and movement on server, visual interpolation/extrapolation |
| M7 | Original skills, fighter roster, map selection and render effects |
| M8 | Original authoritative combat, scoring, respawn and integrity checks |
| M9 | Results, server-only RPC/XP and outbox; live DB gate pending |
| M10 | Timing and quality settings, touch path; real-device/WAN gate pending |
| M11 | Auth, validation, rate limits, reconnection; production security/load gate pending |
| M12 | Local RC, tests, docs, deployment packages; production acceptance pending |
| M12.1 | Dependency security hotfix and compatibility adapter; local audit clean |
| M12.2 | Official Netlify/Render synchronized release; CI and live verification required |
| M12.3 | Direct room invitation, login return, strict game selection; local browser acceptance passed |
| M12.4 | Full live two-account round and result verification pending |

| M13 | Competitive release candidate |
|---|---|
| M13.1 | Separate public ranked 1v1 FIFO queue |
| M13.2 | Atomic Elo, seasonal ranks, idempotency |
| M13.3 | Monthly UTC season and top 50 leaderboard |
| M13.4 | Own match history plus old casual backfill |
| M13.5 | Existing friends/blocks and typed casual invitation; casual group rooms |
| M13.6 | Extended reconnect, loading readiness recovery |
| M13.7 | Server authority, input validation, same-account queue guard, pair rating cap |
| M13.8 | 99 local tests, SQL and 24-socket smoke; live deployment and ranked acceptance pending |

| M14 | Advanced multiplayer |
|---|---|
| M14.1 | Local preview: server-owned skill-band queue; M13 compatibility retained; deployment gate pending |
| M14.2 | Persistent parties, invite authorization, member lifecycle |
| M14.3 | Tournaments, bracket and authoritative progression |
| M14.4 | Skipped by owner — spectator |
| M14.5 | Skipped by owner — replay |
| M14.6 | RC: optional PostgreSQL worker registry, routing, capacity, globally fenced ranked leases |
| M14.7 | RC: traffic/input checks, auth/matchmaker caps, aggregate telemetry, durable result outbox |
| M14.8 | RC: extended local soak and release workflow; hosted acceptance remains gated |

M14.2 implementation checkpoint: local persistent party lifecycle, server-published private native room and authorization tests complete; separate preview branch. Real account and deployment acceptance pending.

M14.3 implementation checkpoint: 4/8-player single-elimination, registered roster, private native rooms, atomic verified bracket advancement and retry. Local SQL/network/regression/build green; staging and operational recovery gates outstanding.

## M15
- M15.1 SDK capabilities and bounded game-scoped saves
- M15.2 confirmed/planned/reviewed release registry
- M15.3 private archived/clean source artifact staging and SHA-256 checks; hosting/deploy approval pending
- M15.4 separate-origin standalone launcher and opaque SDK player
- M15.5 explicit adapter routing; CURSEBOUND only, new engines pending
- M15.6 save isolation and achievement read-only
- M15.7 authorized activation/rollback for registered builds
- M15.8 original static multi-game inventory and HTTP QA; actual playthroughs, hosted and account acceptance pending
- M15.9 private compiled standalone game hosting (14 releases), opt-in pinned preview catalog, browser smoke tests; desktop/mobile gameplay and public access acceptance pending.
