# Resume at M12 hotfix production acceptance
1. CI must pass npm ci, npm test, real WebSocket acceptance, natural completion QA, production build and npm audit.
2. Merge tested release branch to main; verify Netlify production serves M12 and Render deploys the matching patched dependencies. Preserve exact production/preview origin checks.
3. Two distinct signed-in real accounts must finish a match on production, confirm Result: saved and two account stats in Supabase. Test mobile touch and reconnect.
4. Verify outbox durable storage and server load/WAN tests before commercial certification.
5. After acceptance, M13 matchmaking.
