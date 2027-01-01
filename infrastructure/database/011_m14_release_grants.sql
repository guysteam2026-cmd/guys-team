-- Fresh-project compatibility: explicit grant for the server-side ranking RPC.
-- Existing production deployments already granted this in M13.
begin;
grant select on public.profiles to service_role;
-- Tournament FK lookups / account deletion checks and entry search must not scan the full tables.
create index tournament_events_owner on guys_tournaments.events(owner);
create index tournament_events_champion on guys_tournaments.events(champion);
create index tournament_entries_player on guys_tournaments.entries(player);
create index tournament_fixtures_a on guys_tournaments.fixtures(a);
create index tournament_fixtures_b on guys_tournaments.fixtures(b);
create index tournament_fixtures_winner on guys_tournaments.fixtures(winner);
create index tournament_receipts_fixture on guys_tournaments.receipts(fixture);
commit;
