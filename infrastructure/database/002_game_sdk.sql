begin;
create table public.game_saves (
 player_id uuid not null references auth.users(id) on delete cascade,
 game_id text not null check (game_id in ('player-test')),
 save_key text not null check (save_key ~ '^[a-zA-Z0-9_-]{1,64}$'),
 value jsonb not null check (octet_length(value::text)<=16384),
 primary key(player_id,game_id,save_key)
);
alter table public.game_saves enable row level security;
revoke all on public.game_saves from anon, authenticated;
grant select,insert,update on public.game_saves to authenticated;
create policy own_saves on public.game_saves for all to authenticated using (auth.uid()=player_id) with check(auth.uid()=player_id);
create table public.player_achievements (
 player_id uuid not null references auth.users(id) on delete cascade,
 game_id text not null, achievement_id text not null,
 unlocked_at timestamptz not null default now(),
 primary key(player_id,game_id,achievement_id)
);
alter table public.player_achievements enable row level security;
revoke all on public.player_achievements from anon,authenticated;
grant select on public.player_achievements to authenticated;
create policy own_achievements on public.player_achievements for select to authenticated using(auth.uid()=player_id);
commit;
