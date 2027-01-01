# M15 RC — universal game integration

Baseline: M14.8 RC. Do not merge or publish to production before M14 real-account acceptance. No new paid or free hosting services provisioned. Private game source/compiled assets stay outside the public platform Git repo.

## M15.1–M15.8
* Registry: confirmed 15 original titles (including native CURSEBOUND); 5 planned/unverified titles; GUYS Player Test demo. Confirmed does not imply approved/deployed. Existing native multiplayer remains the only integrated game server. No generic client-trusted score submission.
* SDK: opaque iframe handshake (source, session, bounded calls); limited account name/id, scoped save and achievement reads, session, capability discovery. Do not pass JWTs or service keys to game frames. Reload after account change. Cloud save approval is database controlled; 18 writable keys per game: settings, progress, slot-1..slot-16, 16 KiB each; existing arbitrary keys remain readable. Not authoritative game state.
* Launcher: approved immutable HTTPS commit-addressed releases, separate game origins; standalone opens independent tab (local progress), SDK uses opaque iframe and explicit hello. HTTP loopback allowed only in development. Native CURSEBOUND preserves prior behavior and its explicit online adapter with exact room code. Other games are not connected to the multiplayer server. Each game needs its own engine-specific server-authoritative integration.
* Studio: admin only, list verified registered versions; activate/rollback only versions pre-registered in DB and deployed config. No public upload/remote code execution. Config must already include the version. Source import, private artifact hosting, deployment credentials and approval remain operator steps.
* CI: platform QA plus M15 DB and registry/packaging fixtures. Original private releases not included in public CI. Static assets tested locally; visual runtime and full playthrough acceptance remain.

## Import original private builds locally
Download a reviewed compiled GitHub ZIP using the authenticated account, verify the exact commit on GitHub. The archive comment must match the commit (metadata check, not a signature). Keep downloaded ZIPs outside public Git. For the private legacy hub with games/<slug> directories:
```
python scripts/stage-game-archive.py HUB.zip COMMIT /tmp/private-games
python scripts/stage-game-archive.py FLINGVERSE.zip COMMIT /tmp/private-fling --game flingverse
python scripts/stage-game-archive.py TINY.zip COMMIT /tmp/private-tiny --game tiny-mayhem --single-html Tiny-Mayhem.html
python scripts/serve-private-games.py /tmp/private-games /tmp/private-fling /tmp/private-tiny --manifest /tmp/game-releases.json
```
The last command validates every static asset by HTTP SHA-256 and direct HTML resource references, serves each game on its own loopback port, and writes dev-only release config. On Windows choose new folders outside repo rather than /tmp. From a second shell set NEXT_PUBLIC_GUYS_GAME_RELEASES to the contents of the JSON and run npm run dev -w @guys-team/web. Dev URLs only work on your local device; no actual cloud site is published. Tiny Mayhem uses the already-compiled single HTML, not an unbuilt TypeScript index. Archive staging is not security certification of game JS; review code, assets and licenses before deployment.
For a clean private source checkout with reviewed compiled output, use `node scripts/package-game-release.mjs CHECKOUT BUILD OUTPUT ID VERSION COMMIT HTTPS_ENTRY [standalone|sdk]`. It checks pinned git HEAD, tracked cleanliness, build paths, sizes and hashes and packages files externally. The game build command belongs to its separate private repo (e.g. npm ci / approved build script). Never execute unknown build scripts or put private source in a public CI workflow.
## Production/staging publication sequence (not executed)
1. Test each game in desktop/mobile, controls, graphics, audio, saves and original mechanics. Decide which titles may be public, and approve the origin/storage strategy. Need independent secure game origins (can share infrastructure with per-title hostnames); do not host untrusted game JS at the platform account origin. Do not give the game service Supabase service-role credentials.
2. Upload ONLY reviewed compiled files to approved hosting at immutable /<commit>/index.html path. HTTPS required; no mutable latest URL. Verify the final URL, integrity and headers. No new automatic deploy credentials set up.
3. Add reviewed release to NEXT_PUBLIC_GUYS_GAME_RELEASES JSON array: {id,version,commit,entry,kind,active}. Every game must have distinct origin. No private URLs or secrets in client configuration. Rebuild preview. Existing platform entries stay disabled until actual release is configured.
4. Apply 012 on staging (never production by mistake); for a verified SDK game, trusted DB administrator inserts game_sdk_integrations row with saves_enabled=true; for a vetted build register studio_releases(game_id,version). The Studio admin can switch registered versions already configured in the website. Standalone games do not need SDK approval.
5. Validate real account saves across two games/users; native M14 acceptance still required. Publish reviewed game version; on failure use previous approved immutable build. No result submission from game JS.
