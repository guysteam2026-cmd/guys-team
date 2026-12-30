# Resume at M14.1 preview gate
1. Production M13 actual two-account Ranked play through normal completion; verify both players' rating/history in Supabase (currently no ranked rows). Keep production unchanged until gate.
2. Verify M14.1 isolated preview in two browser contexts, cancellation/requeue, inactive assigned player timeout, no-op result for cancelled match, readiness, deploy preview with compatible web/server.
3. Implement M14.2–M14.8 in order. Consolidate queue protocol after transition; persistent parties first. Distributed locks/queue, persistent outbox, spectator/replay, anti-cheat and extended soak remain unimplemented.
