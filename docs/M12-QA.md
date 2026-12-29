# M12 local release-candidate QA
Local simulated identities only. No live production system was changed.
- Node 22: 88 unit/regression tests including full original simulation, deterministic input, roster, all five maps, damage, respawn, invalid/replayed input, result file retry, legacy regression.
- Next.js production build on Node 22 passed.
- Real Colyseus WebSocket: 2 and 4 clients, map/kit selection, native load barrier, movement, disconnect/reconnect using real reconnection token, winner after departure, mock RPC save.
- Two actual Chromium/WebGL browser contexts through the Next.js /play/cursebound route: separate origins and test identities, private room, join, selected garden and two fighter avatars, both loaded with original renderer. Zero uncaught page errors.
- Dedicated native browser fixture with a desktop and landscape touch-emulated context: movement, synchronized coordinates, jump, attack and skill input from keyboard and touch; zero uncaught page errors. Software WebGL emitted performance warnings; not a real-device performance benchmark.
- Five complete original simulation matches (up to 14,400 ticks maximum per match); periodic full snapshot validation. Samples are about 18–20 KB uncompressed JSON at worst in these runs; actual MessagePack bandwidth and WAN load remain to be measured.
- Solo bundle hash unchanged, deterministic extraction/generation.
- SQL migration is supplied, but no live Supabase SQL/RLS or database backup/restore was run. Outbox was tested with a mock failed-then-successful RPC. Deploy persistent storage for surviving process/host restart.
- Limited visual extrapolation only; not full client input rewind/reconciliation or lag compensation. Server-authoritative game logic is implemented; skill balance, mobile FPS, load, comprehensive abuse resistance and production acceptance are pending.
- See evidence/ logs and JSON under m12-evidence.
