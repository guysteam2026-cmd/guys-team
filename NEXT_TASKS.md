# Resume at production acceptance of M12 RC
1. Apply migration 006 with backup to real Supabase; validate two test accounts can read only own stats and cannot call server-only RPC or write tables. Confirm a result is idempotent.
2. Deploy game static bundle, Render server (persistent outbox disk), then Netlify frontend. Verify /health M12 and the actual platform origin.
3. Test two/four real accounts, every kit and map, multiple full matches, player departure and reconnect twice, reload, latency/jitter, real mobile touch and sustained performance. Verify account result/XP in live DB.
4. Profile server load, bandwidth and memory; optimize snapshots/deltas and explore actual input replay/rollback if necessary; test against malformed and abusive clients.
5. Resolve any failed gate before labeling commercial-ready. No live production deployment or real-device certification in current RC.
