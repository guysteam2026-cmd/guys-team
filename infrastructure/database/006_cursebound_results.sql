begin;
create table if not exists public.cursebound_results(match_id uuid primary key,map text not null,winner uuid,players jsonb not null,created_at timestamptz not null default now());
create table if not exists public.cursebound_stats(player_id uuid primary key references auth.users(id) on delete cascade,games bigint not null default 0,wins bigint not null default 0,kos bigint not null default 0,deaths bigint not null default 0,xp bigint not null default 0);
alter table public.cursebound_results enable row level security;
alter table public.cursebound_stats enable row level security;
revoke all on public.cursebound_results,public.cursebound_stats from anon,authenticated;
grant select on public.cursebound_stats to authenticated;
drop policy if exists cursebound_read_stats on public.cursebound_stats;
create policy cursebound_read_stats on public.cursebound_stats for select to authenticated using (auth.uid()=player_id);
create or replace function public.record_cursebound_match(p_match uuid,p_map text,p_winner uuid,p_players jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare r record;
begin
 if p_match is null or p_map is null or p_map not in ('arena','garden','river','roofs','workshop') or jsonb_typeof(p_players) is distinct from 'array' then raise exception 'Invalid match'; end if;
 if jsonb_array_length(p_players) not between 2 and 4 then raise exception 'Invalid roster'; end if;
 if exists(select 1 from jsonb_to_recordset(p_players) as s(player_id uuid,slot int,kos int,deaths int,score int,forfeit boolean) where player_id is null or slot is null or slot not between 1 and 7 or kos is null or kos not between 0 and 500 or deaths is null or deaths not between 0 and 500 or score is null or score not between 0 and 500 or forfeit is null) then raise exception 'Invalid player'; end if;
 if (select count(distinct player_id) from jsonb_to_recordset(p_players) as s(player_id uuid))<>jsonb_array_length(p_players) then raise exception 'Duplicate player'; end if;
 if p_winner is not null and not exists(select 1 from jsonb_to_recordset(p_players) as s(player_id uuid,forfeit boolean) where player_id=p_winner and not forfeit) then raise exception 'Invalid winner'; end if;
 insert into public.cursebound_results values(p_match,p_map,p_winner,p_players,now()) on conflict do nothing;
 if not found then return false; end if;
 for r in select * from jsonb_to_recordset(p_players) as s(player_id uuid,slot int,kos int,deaths int,score int,forfeit boolean) order by player_id loop
 insert into public.cursebound_stats values(r.player_id,1,case when r.player_id=p_winner then 1 else 0 end,r.kos,r.deaths,case when r.forfeit then 0 else 10+5*r.kos+case when r.player_id=p_winner then 25 else 0 end end)
 on conflict(player_id) do update set games=cursebound_stats.games+1,wins=cursebound_stats.wins+excluded.wins,kos=cursebound_stats.kos+excluded.kos,deaths=cursebound_stats.deaths+excluded.deaths,xp=cursebound_stats.xp+excluded.xp;
 end loop;
 return true;
end;$$;
revoke all on function public.record_cursebound_match(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_cursebound_match(uuid,text,uuid,jsonb) to service_role;
commit;
