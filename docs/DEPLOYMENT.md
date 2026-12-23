# V1.0 RC1 — staging only
1. Install Node 22 and npm. Run npm install, review package-lock.json, then npm ci, npm test, npm audit --audit-level=high.
2. Create a disposable Supabase project; apply SQL 001–005 in order. Configure auth redirects and SMTP. Never use production user data in staging.
3. Set public web variables from apps/web/.env.example before npm run build. Set server-only SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the game service environment. Do not expose the service key to the web process.
4. Run npm run start for the built web app and npm run server separately. Use a private staging network. Verify /health on game port 2567 and web port 3000. A reverse proxy must support HTTPS/WSS and WebSocket upgrades; restrict ingress and origins before any public access.
5. Follow RELEASE_GATE.md. Record evidence for each manual gate before updating release-status.json. Run npm run release:check with production environment variables in a trusted terminal. This check is a checklist/configuration guard, not a security audit or automatic deployment.
6. Rollback: retain the previous tested artifact and lockfile; restore its services and environment. Database rollback requires a reviewed migration or verified backup restore; never blindly reverse SQL on live data.

No production deployment, payment activation, or original game assets are included. Separate game origin, distributed matchmaking, durable results, moderation and security review remain pending.
