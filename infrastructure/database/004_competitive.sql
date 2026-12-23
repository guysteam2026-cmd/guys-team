begin;
create table public.competitive_results(match_id uuid primary key, scores jsonb not null, created_at timestamptz default now());
create table public.competitive_stats(player_id uuid primary key references auth.users(id) on delete cascade, games integer not null default 0, wins integer not null default 0, xp integer not null default 0, points integer not null default 0);
alter table public.competitive_results enable row level security;
alter table public.competitive_stats enable row level security;
revoke all on public.competitive_results,public.competitive_stats from anon,authenticated;
grant select on public.competitive_stats to authenticated;
create policy stats_read on public.competitive_stats for select to authenticated using (true);
create function public.record_competitive_match(p_match uuid,p_scores jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; best integer; winners integer; r record;
begin
 if jsonb_typeof(p_scores) is distinct from 'array' then raise exception 'Invalid scores'; end if;
 n:=jsonb_array_length(p_scores);
 if n<2 or n>4 then raise exception 'Invalid player count'; end if;
 if exists(select 1 from jsonb_to_recordset(p_scores) as s(player_id uuid,score integer) where player_id is null or score is null or score<0 or score>120) then raise exception 'Invalid score'; end if;
 if (select count(distinct player_id) from jsonb_to_recordset(p_scores) as s(player_id uuid,score integer))<>n then raise exception 'Duplicate player'; end if;
 insert into public.competitive_results(match_id,scores) values(p_match,p_scores) on conflict do nothing;
 if not found then return false; end if;
 select max(score) into best from jsonb_to_recordset(p_scores) as s(player_id uuid,score integer);
 select count(*) into winners from jsonb_to_recordset(p_scores) as s(player_id uuid,score integer) where score=best;
 for r in select * from jsonb_to_recordset(p_scores) as s(player_id uuid,score integer) order by player_id loop
 insert into public.competitive_stats values(r.player_id,1,case when r.score=best and winners=1 then 1 else 0 end,20+r.score,case when r.score=best and winners=1 then 30 when r.score=best then 15 else 5 end)
 on conflict(player_id) do update set games=competitive_stats.games+1,wins=competitive_stats.wins+excluded.wins,xp=competitive_stats.xp+excluded.xp,points=competitive_stats.points+excluded.points;
 end loop;
 return true;
end; $$;
revoke all on function public.record_competitive_match(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_competitive_match(uuid,jsonb) to service_role;
commit;
