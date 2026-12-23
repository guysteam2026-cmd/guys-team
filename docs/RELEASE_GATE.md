# V0.9 release gate — NOT approved for production
- Run npm test and npm run build after installing dependencies; generate and commit a reviewed lockfile.
- Apply migrations 001–005 on a disposable Supabase project. Test cross-account RLS, admin denial, duplicate results, blocked messages and saves.
- Run two authenticated browsers: join, play, reconnect, verify persistent result and leaderboard. Test guest exclusion.
- Test reverse proxy TLS/WSS, origin allowlist, handshake/IP rate limits and separate game origin. Current message budget only limits recognized messages after connection; not DDoS or bot prevention.
- Target Rush still trusts hit intent; automated clients can score. Do not award valuable prizes.
- Test load at increasing concurrency with latency/error/memory measurements; no capacity claim yet.
- Configure encrypted database backups and perform restore drill on a disposable database. Configure alerts and redact credentials from logs.
- Persistent result queue, Redis, moderation operations, payment integration and independent security review remain outstanding.
- Release owner must sign off each item before public launch.
