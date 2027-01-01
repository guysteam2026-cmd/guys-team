# Resume at M14.8 release candidate
1. M14.4 and M14.5 skipped at owner's request. M14.6/7 implementation and M14.8 local automated QA complete. Keep M13 on production until staging acceptance.
2. Provision separate staging Supabase, Render, Netlify (free plan only with owner approval), apply all 001–011, verify service role grants and advisors. Configure direct WSS and test without production keys. Release branch `release/m14-rc`; no forced merge.
3. Test real accounts in hosted staged ranked match through normal completion and verify both results/MMR; skill/party and four-account tournament through final; mobile/WAN and backup/restart. Production M13 ranked acceptance also outstanding. Configure persistent outbox disk and distinct endpoints before enabling cluster.
4. Obtain owner acceptance; apply pending additive migrations to verified production and coordinate backend-first, then Netlify web release. Recheck health, actual match results and no regressions. Staged testing is not commercial certification.

## M15 acceptance
- Approve hosting and visibility for compiled private releases (keep source private).
- Verify actual desktop/mobile gameplay and local save for each original game; add SDK adapter and cloud-save acceptance per title.
- Finish two-account M14 Ranked and four-account tournament on hosted staging before production. Native multiplayer adapters for new titles are separate integration tasks.

## M15.9 follow-up
- Private artifact hosting is complete; keep production unchanged and preview flag off there. Use `docs/M15.9_HOSTING.md` for the fixed release and owner-only access.
- Test all 14 games on GPU-capable desktop and mobile; verify full playthroughs, controls, local saves and isolation; then obtain approval for public access and staged platform activation. Never transmit account data to the shared game origin. Integrate SDK/multiplayer per game separately.
