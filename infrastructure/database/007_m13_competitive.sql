-- Additive M13 migration; old RPC remains available for M12 sessions.
begin;
create table public.game_rankings (
 game text not null, season date not null, player_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null check(char_length(display_name) between 2 and 32),
 mmr int not null default 1000 check(mmr between 0 and 100000), games int not null default 0 check(games>=0),
 wins int not null default 0 check(wins between 0 and games),
 primary key(game,season,player_id)
);
create index game_rankings_player on public.game_rankings(player_id);
create index game_rankings_top on public.game_rankings(game,season,mmr desc,player_id);
create table public.game_match_history (
 game text not null, match_id uuid not null references public.cursebound_results(match_id) on delete cascade,
 player_id uuid not null references auth.users(id) on delete cascade, season date,
 mode text not null check(mode in ('casual','ranked')), map text not null,
 outcome text not null check(outcome in ('win','loss','draw','forfeit')),
 kos int not null, deaths int not null, score int not null, rating_delta int not null default 0,
 mmr_after int, created_at timestamptz not null,
 primary key(game,match_id,player_id)
);
create index game_history_match on public.game_match_history(match_id);
create index game_history_player on public.game_match_history(player_id,game,created_at desc);
-- A daily pair limit reduces repeated-win farming; subsequent duels still appear in history.
create table public.ranked_pair_limits (
 game text not null, day date not null, player_low uuid not null references auth.users(id) on delete cascade,
 player_high uuid not null references auth.users(id) on delete cascade, games int not null default 0,
 primary key(game,day,player_low,player_high), check(player_low<player_high), check(games>0)
);
create index ranked_pair_limits_low on public.ranked_pair_limits(player_low);
create index ranked_pair_limits_high on public.ranked_pair_limits(player_high);
alter table public.ranked_pair_limits enable row level security;
revoke all on public.ranked_pair_limits from public,anon,authenticated;
grant select,insert,update on public.ranked_pair_limits to service_role;
alter table public.game_rankings enable row level security;
alter table public.game_match_history enable row level security;
revoke all on public.game_rankings,public.game_match_history from public,anon,authenticated;
grant select on public.game_rankings,public.game_match_history to authenticated;
grant select,insert,update on public.game_rankings,public.game_match_history to service_role;
create policy ranked_read on public.game_rankings for select to authenticated using(true);
create policy history_self on public.game_match_history for select to authenticated using((select auth.uid())=player_id);
-- Preserve old matches as casual history; no new XP or ratings for them.
insert into public.game_match_history(game,match_id,player_id,mode,map,outcome,kos,deaths,score,created_at)
select 'cursebound',r.match_id,p.player_id,'casual',r.map,case when p.forfeit then 'forfeit' when r.winner=p.player_id then 'win' when r.winner is null then 'draw' else 'loss' end,p.kos,p.deaths,p.score,r.created_at
from public.cursebound_results r cross join lateral jsonb_to_recordset(r.players) p(player_id uuid,kos int,deaths int,score int,forfeit boolean)
join auth.users u on u.id=p.player_id on conflict do nothing;
create function public.record_cursebound_m13(p_match uuid,p_map text,p_winner uuid,p_players jsonb,p_mode text,p_season date default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r record; a uuid; b uuid; ar int; br int; a_delta int:=0; b_delta int:=0; actual numeric; pair_games int; delta int; after_rating int; now_at timestamptz:=now();
begin
 if p_mode is null or p_mode not in ('ranked','casual') then raise exception 'Invalid mode'; end if;
 if p_mode='ranked' and (jsonb_array_length(p_players)<>2 or p_season is null or extract(day from p_season)<>1 or p_season>date_trunc('month',now_at at time zone 'UTC')::date) then raise exception 'Invalid ranked match'; end if;
 if p_mode='casual' and p_season is not null then raise exception 'Invalid casual season'; end if;
 -- Existing RPC validates and atomically persists XP. A duplicate never updates ratings/history.
 if not public.record_cursebound_match(p_match,p_map,p_winner,p_players) then return false; end if;
 if p_mode='ranked' then
  select min(player_id::text)::uuid,max(player_id::text)::uuid into a,b from jsonb_to_recordset(p_players) p(player_id uuid);
  -- Stable lock order prevents overlapping ranked updates from racing.
  insert into public.game_rankings(game,season,player_id,display_name)
  select 'cursebound',p_season,p.player_id,coalesce(pr.display_name,'Player') from jsonb_to_recordset(p_players) p(player_id uuid)
  left join public.profiles pr on pr.id=p.player_id order by p.player_id on conflict do nothing;
  perform 1 from public.game_rankings where game='cursebound' and season=p_season and player_id in (a,b) order by player_id for update;
  select mmr into ar from public.game_rankings where game='cursebound' and season=p_season and player_id=a;
  select mmr into br from public.game_rankings where game='cursebound' and season=p_season and player_id=b;
  actual:=case when p_winner=a then 1 when p_winner=b then 0 else 0.5 end;
  a_delta:=round(32*(actual-1/(1+power(10::numeric,greatest(-8::numeric,least(8::numeric,(br-ar)/400.0))))));
  b_delta:=-a_delta;
  insert into public.ranked_pair_limits(game,day,player_low,player_high,games)
  values('cursebound',(now_at at time zone 'UTC')::date,a,b,1)
  on conflict(game,day,player_low,player_high) do update set games=ranked_pair_limits.games+1 returning games into pair_games;
  if pair_games>3 then a_delta:=0; b_delta:=0; end if;
 end if;
 for r in select * from jsonb_to_recordset(p_players) p(player_id uuid,kos int,deaths int,score int,forfeit boolean) order by player_id loop
  delta:=0; after_rating:=null;
  if p_mode='ranked' then
   delta:=case when r.player_id=a then a_delta else b_delta end;
   -- Clamp at rating bounds and record the actual delta.
   select greatest(0,least(100000,mmr+delta))-mmr into delta from public.game_rankings where game='cursebound' and season=p_season and player_id=r.player_id;
   update public.game_rankings gr set mmr=gr.mmr+delta,games=gr.games+1,wins=gr.wins+case when r.player_id=p_winner then 1 else 0 end,
   display_name=coalesce((select display_name from public.profiles where id=r.player_id),'Player')
   where gr.game='cursebound' and gr.season=p_season and gr.player_id=r.player_id returning gr.mmr into after_rating;
  end if;
  insert into public.game_match_history values('cursebound',p_match,r.player_id,p_season,p_mode,p_map,case when r.forfeit then 'forfeit' when r.player_id=p_winner then 'win' when p_winner is null then 'draw' else 'loss' end,r.kos,r.deaths,r.score,delta,after_rating,now_at);
 end loop;
 return true;
end;$$;
revoke all on function public.record_cursebound_m13(uuid,text,uuid,jsonb,text,date) from public,anon,authenticated;
grant execute on function public.record_cursebound_m13(uuid,text,uuid,jsonb,text,date) to service_role;
-- Existing production role already has SELECT on profiles; no existing grants changed.
commit;
