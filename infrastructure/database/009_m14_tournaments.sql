-- M14.3 preview: private 4/8-player single elimination, no stakes or ranking changes.
begin;
create schema guys_tournaments;
revoke all on schema guys_tournaments from public,anon,authenticated;
grant usage on schema guys_tournaments to authenticated,service_role;
create table guys_tournaments.events(id uuid primary key default gen_random_uuid(), owner uuid not null references auth.users(id), title text not null check(char_length(title) between 3 and 48), size int not null check(size in (4,8)), status text not null default 'open' check(status in ('open','running','finished','cancelled')), champion uuid references auth.users(id), created_at timestamptz not null default now());
create table guys_tournaments.entries(event_id uuid references guys_tournaments.events(id) on delete cascade, player uuid references auth.users(id), seed int not null check(seed between 1 and 8), primary key(event_id,player), unique(event_id,seed));
create table guys_tournaments.fixtures(id uuid primary key default gen_random_uuid(), event_id uuid not null references guys_tournaments.events(id) on delete cascade, round int not null check(round between 1 and 3), position int not null check(position between 1 and 4), a uuid references auth.users(id), b uuid references auth.users(id), winner uuid references auth.users(id), room text, result uuid unique references public.cursebound_results(match_id), unique(event_id,round,position), check(a is null or b is null or a<>b), check(winner is null or winner in(a,b)));
-- A permanent attempt receipt makes retry after a lost HTTP response harmless (including draws).
create table guys_tournaments.receipts(match_id uuid primary key references public.cursebound_results(match_id), fixture uuid not null references guys_tournaments.fixtures(id), room text not null);
alter table guys_tournaments.events enable row level security;
alter table guys_tournaments.entries enable row level security;
alter table guys_tournaments.fixtures enable row level security;
alter table guys_tournaments.receipts enable row level security;
revoke all on all tables in schema guys_tournaments from public,anon,authenticated;
grant select,update on guys_tournaments.events,guys_tournaments.fixtures to service_role;
grant select,insert on guys_tournaments.receipts to service_role;
create function guys_tournaments.state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); out jsonb;
begin
 if me is null then raise exception 'Sign in required'; end if;
 select coalesce(jsonb_agg(to_jsonb(e)||jsonb_build_object('joined',exists(select 1 from guys_tournaments.entries n where n.event_id=e.id and n.player=me),'entries',(select coalesce(jsonb_agg(jsonb_build_object('player',n.player,'seed',n.seed,'name',coalesce(p.display_name,'Player')) order by n.seed),'[]') from guys_tournaments.entries n left join public.profiles p on p.id=n.player where n.event_id=e.id),'fixtures',(select coalesce(jsonb_agg((to_jsonb(f)-'room')||jsonb_build_object('room',case when me in(f.a,f.b) then f.room end) order by f.round,f.position),'[]') from guys_tournaments.fixtures f where f.event_id=e.id)) order by e.created_at desc),'[]') into out from (select * from guys_tournaments.events x where x.status='open' or x.owner=me or exists(select 1 from guys_tournaments.entries n where n.event_id=x.id and n.player=me) order by x.created_at desc limit 30) e;
 return out;
end $$;
create function guys_tournaments.action(p_action text,p_event uuid,p_title text,p_size int) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); e guys_tournaments.events%rowtype; n int; r int; j int; new_id uuid;
begin
 if me is null then raise exception 'Sign in required'; end if;
 perform pg_advisory_xact_lock(1403,1);
 if p_action='create' then
  if p_size is null or p_size not in(4,8) or p_title is null or char_length(trim(p_title)) not between 3 and 48 then raise exception 'Invalid event'; end if;
  if exists(select 1 from guys_tournaments.events where owner=me and status in('open','running')) then raise exception 'Active event already exists'; end if;
  insert into guys_tournaments.events(owner,title,size) values(me,trim(p_title),p_size) returning id into new_id;
  insert into guys_tournaments.entries values(new_id,me,1);return new_id;
 end if;
 select * into e from guys_tournaments.events where id=p_event;
 if not found or e.status<>'open' then raise exception 'Registration closed'; end if;
 if p_action='join' then
  if exists(select 1 from guys_tournaments.entries where event_id=e.id and player=me) then return e.id; end if;
  select count(*) into n from guys_tournaments.entries where event_id=e.id;
  if n>=e.size then raise exception 'Event full'; end if;
  select s into n from generate_series(1,e.size) s where not exists(select 1 from guys_tournaments.entries x where x.event_id=e.id and x.seed=s) order by s limit 1;
  insert into guys_tournaments.entries values(e.id,me,n);
 elsif p_action='leave' then
  if me=e.owner then raise exception 'Owner must cancel'; end if;
  delete from guys_tournaments.entries where event_id=e.id and player=me;
 elsif p_action='cancel' and me=e.owner then update guys_tournaments.events set status='cancelled' where id=e.id;
 elsif p_action='start' and me=e.owner then
  if (select count(*) from guys_tournaments.entries where event_id=e.id)<>e.size then raise exception 'Event must be full'; end if;
  n:=e.size/2;r:=1;
  while n>=1 loop
   for j in 1..n loop
    insert into guys_tournaments.fixtures(event_id,round,position,a,b) values(e.id,r,j,case when r=1 then (select player from guys_tournaments.entries where event_id=e.id and seed=j) end,case when r=1 then (select player from guys_tournaments.entries where event_id=e.id and seed=e.size+1-j) end);
   end loop;
   n:=n/2;r:=r+1;
  end loop;
  update guys_tournaments.events set status='running' where id=e.id;
 else raise exception 'Action unavailable'; end if;
 return e.id;
end $$;
-- Game server only: atomic assignment and every admission checked against the same pair.
create function public.tournament_claim(p_fixture uuid,p_player uuid,p_room text) returns boolean language plpgsql security invoker set search_path='' as $$
declare f guys_tournaments.fixtures%rowtype;
begin
 perform pg_advisory_xact_lock(1403,1);
 select * into f from guys_tournaments.fixtures where id=p_fixture;
 if not found or p_player is null or p_room is null or p_room !~ '^[A-Za-z0-9_-]{1,80}$' or f.a is null or f.b is null or p_player not in(f.a,f.b) or f.winner is not null or (f.room is not null and f.room<>p_room) then raise exception 'Fixture unavailable'; end if;
 update guys_tournaments.fixtures set room=p_room where id=p_fixture;
 return true;
end $$;
create function public.tournament_release(p_fixture uuid,p_room text) returns void language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(1403,1);
 update guys_tournaments.fixtures set room=null where id=p_fixture and room=p_room and winner is null;
end $$;
create function public.record_cursebound_tournament(p_match uuid,p_map text,p_winner uuid,p_players jsonb,p_mode text,p_season date,p_fixture uuid,p_room text) returns boolean language plpgsql security invoker set search_path='' as $$
declare f guys_tournaments.fixtures%rowtype; receipt guys_tournaments.receipts%rowtype; n int;
begin
 perform pg_advisory_xact_lock(1403,1);
 select * into receipt from guys_tournaments.receipts where match_id=p_match;
 if found then
  if receipt.fixture<>p_fixture or receipt.room<>p_room then raise exception 'Conflicting result'; end if;
  return true;
 end if;
 select * into f from guys_tournaments.fixtures where id=p_fixture;
 if not found or f.room is null or f.room is distinct from p_room or f.winner is not null or f.a is null or f.b is null or p_map is distinct from 'arena' or p_mode is distinct from 'casual' or p_season is not null or jsonb_array_length(p_players) is distinct from 2 or (p_winner is not null and p_winner not in(f.a,f.b)) then raise exception 'Invalid fixture result'; end if;
 select count(distinct player_id) into n from jsonb_to_recordset(p_players) x(player_id uuid) where player_id in(f.a,f.b);
 if n<>2 then raise exception 'Incorrect roster'; end if;
 if not public.record_cursebound_m13(p_match,p_map,p_winner,p_players,'casual',null) then raise exception 'Match already used'; end if;
 insert into guys_tournaments.receipts values(p_match,p_fixture,p_room);
 update guys_tournaments.fixtures set winner=p_winner,result=case when p_winner is not null then p_match end,room=null where id=f.id;
 if p_winner is not null then
  if mod(f.position,2)=1 then update guys_tournaments.fixtures set a=p_winner where event_id=f.event_id and round=f.round+1 and position=(f.position+1)/2;
  else update guys_tournaments.fixtures set b=p_winner where event_id=f.event_id and round=f.round+1 and position=(f.position+1)/2;end if;
  if not found then update guys_tournaments.events set status='finished',champion=p_winner where id=f.event_id;end if;
 end if;
 return true;
end $$;
revoke all on all functions in schema guys_tournaments from public,anon,authenticated;
grant execute on function guys_tournaments.state(),guys_tournaments.action(text,uuid,text,int) to authenticated;
create function public.tournament_state() returns jsonb language sql stable security invoker set search_path='' as $$select guys_tournaments.state()$$;
create function public.tournament_action(p_action text,p_event uuid default null,p_title text default null,p_size int default null) returns uuid language sql security invoker set search_path='' as $$select guys_tournaments.action(p_action,p_event,p_title,p_size)$$;
revoke all on function public.tournament_state(),public.tournament_action(text,uuid,text,int),public.tournament_claim(uuid,uuid,text),public.tournament_release(uuid,text),public.record_cursebound_tournament(uuid,text,uuid,jsonb,text,date,uuid,text) from public,anon,authenticated;
grant execute on function public.tournament_state(),public.tournament_action(text,uuid,text,int) to authenticated;
grant execute on function public.tournament_claim(uuid,uuid,text),public.tournament_release(uuid,text),public.record_cursebound_tournament(uuid,text,uuid,jsonb,text,date,uuid,text) to service_role;
commit;
