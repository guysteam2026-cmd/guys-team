# M12 — CURSEBOUND original multiplayer release candidate
- Baseline M5; solo original bundle SHA-256 unchanged: 15869c21bc37f4149b2ece4cbc375759a0179c7a77f8511492e694a8c24e0dce.
- M6: original 60 Hz simulation extracted deterministically from supplied bundle; server is authoritative for full original terrain/movement, 20 Hz snapshots with interpolation and bounded visual extrapolation; no full rollback or input replay prediction.
- M7/M8: seven original fighters, five maps, original actions/skills/guard/damage/combos/props/zones/projectiles/seals/respawn and FFA timer/scoring. Old M4/M5 room paths kept for compatibility.
- M9: server result outbox, retry and idempotent SQL RPC, own-account XP/stat display. Mock persistence tested; live database migration and persistence pending; durable hosting disk required.
- M10: original adaptive graphics, touch controls and bounded network/simulation timing; real-device performance and WAN/load not validated.
- M11: authenticated 2–4 player rooms, per-connection rate limits, strict input/sequence validation, load barrier, disconnect/reconnect grace, authoritative server results. Not a comprehensive penetration test.
- M12: local QA and release package. No deployment or commercial production approval.
