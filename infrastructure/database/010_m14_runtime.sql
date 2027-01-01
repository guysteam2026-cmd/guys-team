-- Optional multi-worker control plane, service-only; no change to existing players/results.
begin;
create schema guys_runtime;
revoke all on schema guys_runtime from public,anon,authenticated;
grant usage on schema guys_runtime to service_role;
create table guys_runtime.workers(
 id uuid primary key, endpoint text not null unique check(endpoint ~ '^wss?://[A-Za-z0-9.-]+(:[0-9]{1,5})?$' and char_length(endpoint)<=200),
 started timestamptz not null default clock_timestamp(), expires timestamptz not null,
 accepting boolean not null, capacity int not null check(capacity between 1 and 1000), active int not null check(active between 0 and 1000), players int not null check(players between 0 and 200000)
);
create table guys_runtime.rooms(code text primary key check(code ~ '^[A-Za-z0-9_-]{1,80}$'),worker uuid not null references guys_runtime.workers(id) on delete cascade);
create index runtime_rooms_worker on guys_runtime.rooms(worker);
create table guys_runtime.leases(player uuid primary key,worker uuid not null references guys_runtime.workers(id) on delete cascade,owner text not null check(owner ~ '^[A-Za-z0-9_-]{1,80}$'),expires timestamptz not null);
create index runtime_leases_worker on guys_runtime.leases(worker);
alter table guys_runtime.workers enable row level security;
alter table guys_runtime.rooms enable row level security;
alter table guys_runtime.leases enable row level security;
revoke all on all tables in schema guys_runtime from public,anon,authenticated;
grant select,insert,update,delete on all tables in schema guys_runtime to service_role;
-- A boot UUID fences separate processes, including an old process on the same endpoint.
-- Every heartbeat publishes its current rooms and renews only its exact current leases.
create function public.runtime_heartbeat(p_worker uuid,p_endpoint text,p_accepting boolean,p_capacity int,p_players int,p_rooms jsonb,p_leases jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare t timestamptz:=clock_timestamp(); old uuid; n int;
begin
 if p_worker is null or p_endpoint is null or p_accepting is null or p_capacity is null or p_players is null or jsonb_typeof(p_rooms) is distinct from 'array' or jsonb_typeof(p_leases) is distinct from 'array' then raise exception 'Invalid heartbeat'; end if;
 n:=jsonb_array_length(p_rooms);
 if n>p_capacity or jsonb_array_length(p_leases)>200000 then raise exception 'Capacity exceeded'; end if;
 perform pg_advisory_xact_lock(1406,1);
 select id into old from guys_runtime.workers where endpoint=p_endpoint and id<>p_worker;
 if found then
  if exists(select 1 from guys_runtime.workers where id=old and expires>t) then raise exception 'Endpoint already owned'; end if;
  delete from guys_runtime.workers where id=old;
 end if;
 -- An expired boot cannot revive after a replacement; reject resuming live matches locally.
 if exists(select 1 from guys_runtime.workers where id=p_worker and endpoint<>p_endpoint) then raise exception 'Worker endpoint mismatch';end if;
 insert into guys_runtime.workers(id,endpoint,expires,accepting,capacity,active,players) values(p_worker,p_endpoint,t+interval '45 seconds',p_accepting,p_capacity,n,p_players)
 on conflict(id) do update set expires=excluded.expires,accepting=excluded.accepting,capacity=excluded.capacity,active=excluded.active,players=excluded.players;
 delete from guys_runtime.rooms where worker=p_worker and code not in(select jsonb_array_elements_text(p_rooms));
 -- Never steal a room code from a currently alive worker.
 delete from guys_runtime.rooms r using guys_runtime.workers w where r.worker=w.id and w.expires<=t and r.code in(select jsonb_array_elements_text(p_rooms));
 insert into guys_runtime.rooms(code,worker) select distinct jsonb_array_elements_text(p_rooms),p_worker on conflict(code) do nothing;
 if exists(select 1 from guys_runtime.rooms where code in(select jsonb_array_elements_text(p_rooms)) and worker<>p_worker) then raise exception 'Room collision';end if;
 update guys_runtime.leases l set expires=t+interval '45 seconds' from jsonb_to_recordset(p_leases) x(player uuid,owner text) where l.player=x.player and l.owner=x.owner and l.worker=p_worker and l.expires>t;
 -- If any presented lease was lost, heartbeat fails and runner fences itself.
 if exists(select 1 from jsonb_to_recordset(p_leases) x(player uuid,owner text) where not exists(select 1 from guys_runtime.leases l where l.player=x.player and l.owner=x.owner and l.worker=p_worker and l.expires>t)) then raise exception 'Lease lost'; end if;
 delete from guys_runtime.leases where expires<=t;
 delete from guys_runtime.workers where expires<t-interval '1 day';
 return true;
end $$;
create function public.runtime_route(p_kind text,p_room text default null) returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w guys_runtime.workers%rowtype;
begin
 if p_room is not null then
  select x.* into w from guys_runtime.workers x join guys_runtime.rooms r on r.worker=x.id where r.code=p_room and x.expires>statement_timestamp();
 elsif p_kind in('skill','ranked','quick') then
  -- Stable coordinator avoids splitting matchmaking queues across workers. Running matches stay on their owner.
  select * into w from guys_runtime.workers where expires>statement_timestamp() and accepting order by started,id limit 1;
 elsif p_kind in('private','party','tournament','arena') then
  select * into w from guys_runtime.workers where expires>statement_timestamp() and accepting and active<capacity order by active::numeric/capacity,players,started,id limit 1;
 else raise exception 'Invalid route'; end if;
 if not found then return null;end if;
 return jsonb_build_object('endpoint',w.endpoint,'worker',w.id);
end $$;
-- Compare-and-set ranked ownership, including atomic queue -> match handoff.
create function public.runtime_lease(p_action text,p_player uuid,p_worker uuid,p_owner text,p_previous text default null) returns boolean language plpgsql security invoker set search_path='' as $$
declare t timestamptz:=clock_timestamp(); changed int;
begin
 if p_player is null or p_worker is null or p_owner is null or p_owner !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'Invalid lease';end if;
 perform pg_advisory_xact_lock(1406,1);
 if p_action='release' then
  delete from guys_runtime.leases where player=p_player and worker=p_worker and owner=p_owner;return true;
 end if;
 if not exists(select 1 from guys_runtime.workers where id=p_worker and expires>t) then return false;end if;
 if p_action='claim' then
  insert into guys_runtime.leases values(p_player,p_worker,p_owner,t+interval '45 seconds')
  on conflict(player) do update set worker=excluded.worker,owner=excluded.owner,expires=excluded.expires where leases.expires<=t;
 elsif p_action='transfer' then
  update guys_runtime.leases set owner=p_owner,expires=t+interval '45 seconds' where player=p_player and worker=p_worker and owner=p_previous and expires>t;
 else raise exception 'Invalid lease action';end if;
 get diagnostics changed=row_count;return changed=1;
end $$;
revoke all on function public.runtime_heartbeat(uuid,text,boolean,int,int,jsonb,jsonb),public.runtime_route(text,text),public.runtime_lease(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.runtime_heartbeat(uuid,text,boolean,int,int,jsonb,jsonb),public.runtime_route(text,text),public.runtime_lease(text,uuid,uuid,text,text) to service_role;
commit;
