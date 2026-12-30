-- M14.2 additive preview. Apply only after isolated QA and release approval.
-- No existing social, match, ranking or XP tables are modified.
begin;
create schema guys_parties;
revoke all on schema guys_parties from public,anon,authenticated;
grant usage on schema guys_parties to authenticated;
create table guys_parties.parties (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default clock_timestamp(),
 room_code text check(room_code ~ '^[A-Za-z0-9_-]{1,80}$'),
 room_until timestamptz,
 shared_by uuid references public.profiles(id) on delete set null,
 check((room_code is null)=(room_until is null))
);
create table guys_parties.members (
 player_id uuid primary key references public.profiles(id) on delete cascade,
 party_id uuid not null references guys_parties.parties(id) on delete cascade,
 joined_at timestamptz not null default clock_timestamp(),
 ready boolean not null default false
);
create index party_members_party on guys_parties.members(party_id,joined_at,player_id);
create table guys_parties.invites (
 party_id uuid not null references guys_parties.parties(id) on delete cascade,
 recipient uuid not null references public.profiles(id) on delete cascade,
 inviter uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 declined boolean not null default false,
 primary key(party_id,recipient), check(recipient<>inviter)
);
create index party_invites_recipient on guys_parties.invites(recipient,expires_at);
alter table guys_parties.parties enable row level security;
alter table guys_parties.members enable row level security;
alter table guys_parties.invites enable row level security;
revoke all on all tables in schema guys_parties from public,anon,authenticated;
-- Derive leadership from oldest member, including after account deletion.
create function guys_parties.leader(p uuid) returns uuid language sql stable set search_path='' as $$
 select player_id from guys_parties.members where party_id=p order by joined_at,player_id limit 1
$$;
create function guys_parties.blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.blocks where (owner=a and target=b) or (owner=b and target=a))
$$;
create function guys_parties.friends(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.friendships where accepted and ((sender=a and recipient=b) or (sender=b and recipient=a))) and not guys_parties.blocked(a,b)
$$;
create function guys_parties.conflict(p uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from guys_parties.members a join guys_parties.members b on a.party_id=b.party_id and a.player_id<b.player_id where a.party_id=p and guys_parties.blocked(a.player_id,b.player_id))
$$;
create function guys_parties.clear_room(p uuid) returns void language sql set search_path='' as $$
 update guys_parties.parties set room_code=null,room_until=null,shared_by=null where id=p;
 update guys_parties.members set ready=false where party_id=p;
$$;
-- Privileged helpers live only in a non-exposed schema. No caller-supplied identity.
create function guys_parties.read_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid := auth.uid(); p uuid; boss uuid; restricted boolean; result jsonb; incoming jsonb; outgoing jsonb;
begin
 if me is null or not exists(select 1 from public.profiles where id=me) then raise exception 'Sign in required'; end if;
 select party_id into p from guys_parties.members where player_id=me;
 boss:=guys_parties.leader(p); restricted:=guys_parties.conflict(p);
 select coalesce(jsonb_agg(jsonb_build_object('party_id',i.party_id,'inviter',i.inviter,'name',pr.display_name,'expires_at',i.expires_at) order by i.created_at desc),'[]'::jsonb) into incoming
 from guys_parties.invites i join public.profiles pr on pr.id=i.inviter
 where i.recipient=me and not i.declined and i.expires_at>now() and i.inviter=guys_parties.leader(i.party_id)
  and guys_parties.friends(me,i.inviter) and not guys_parties.conflict(i.party_id)
  and not exists(select 1 from guys_parties.members m where m.party_id=i.party_id and guys_parties.blocked(me,m.player_id));
 if p is null then return jsonb_build_object('party',null,'incoming',incoming,'outgoing','[]'::jsonb); end if;
 select coalesce(jsonb_agg(jsonb_build_object('recipient',i.recipient,'name',pr.display_name,'expires_at',i.expires_at) order by i.created_at desc),'[]'::jsonb) into outgoing
 from guys_parties.invites i join public.profiles pr on pr.id=i.recipient
 where i.party_id=p and boss=me and i.inviter=me and not i.declined and i.expires_at>now() and guys_parties.friends(me,i.recipient);
 select jsonb_build_object('id',g.id,'is_leader',boss=me,'member_count',(select count(*) from guys_parties.members m where m.party_id=p),
 'restricted',restricted,'room_code',case when not restricted and g.shared_by=boss and g.room_until>now() then g.room_code else null end,
 'room_until',case when not restricted and g.shared_by=boss and g.room_until>now() then g.room_until else null end,
 'members',(select coalesce(jsonb_agg(jsonb_build_object('player_id',m.player_id,'name',pr.display_name,'leader',m.player_id=boss,'ready',m.ready) order by m.joined_at,m.player_id),'[]'::jsonb)
 from guys_parties.members m join public.profiles pr on pr.id=m.player_id
 where m.party_id=p and not guys_parties.blocked(me,m.player_id))) into result
 from guys_parties.parties g where g.id=p;
 return jsonb_build_object('party',result,'incoming',incoming,'outgoing',outgoing);
end $$;
create function guys_parties.act(p_action text,p_peer uuid,p_party uuid,p_room text,p_ready boolean) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); p uuid; boss uuid; target_party uuid; t timestamptz:=clock_timestamp();
begin
 if me is null or not exists(select 1 from public.profiles where id=me) then raise exception 'Sign in required'; end if;
 -- Serialize party mutations (single small deployment). Revisit per-party locks at scale.
 perform pg_advisory_xact_lock(1402,1);
 select party_id into p from guys_parties.members where player_id=me;
 boss:=guys_parties.leader(p);
 if p_action='create' then
  if p is not null then raise exception 'Already in a party'; end if;
  insert into guys_parties.parties default values returning id into p;
  insert into guys_parties.members(player_id,party_id) values(me,p);
  delete from guys_parties.invites where recipient=me;
 elsif p_action='accept' then
  if p is not null then raise exception 'Already in a party'; end if;
  select i.party_id,i.inviter into target_party,boss from guys_parties.invites i where i.party_id=p_party and i.recipient=me and not i.declined and i.expires_at>t;
  if target_party is null or boss is distinct from guys_parties.leader(target_party) then raise exception 'Invitation unavailable'; end if;
  -- Same pair locks as social_action; acquire ordered hashes for all relevant pairs.
  perform pg_advisory_xact_lock(k) from (select distinct hashtextextended(least(me,m.player_id)::text||greatest(me,m.player_id)::text,0) k from guys_parties.members m where m.party_id=target_party order by k) locks;
  if not guys_parties.friends(me,boss) or guys_parties.conflict(target_party) or exists(select 1 from guys_parties.members m where m.party_id=target_party and guys_parties.blocked(me,m.player_id)) then raise exception 'Invitation unavailable'; end if;
  if (select count(*) from guys_parties.members where party_id=target_party)>=4 then raise exception 'Party full'; end if;
  insert into guys_parties.members(player_id,party_id) values(me,target_party);
  delete from guys_parties.invites where recipient=me;
  perform guys_parties.clear_room(target_party);
 elsif p_action='decline' then
  update guys_parties.invites set declined=true where party_id=p_party and recipient=me and not declined and expires_at>t;
  if not found then raise exception 'Invitation unavailable'; end if;
 elsif p is null then raise exception 'Join a party first';
 elsif p_action='leave' then
  delete from guys_parties.members where player_id=me;
  if boss=me then delete from guys_parties.invites where party_id=p; end if;
  if not exists(select 1 from guys_parties.members where party_id=p) then delete from guys_parties.parties where id=p;
  else perform guys_parties.clear_room(p); end if;
 elsif p_action='ready' then
  if p_ready is null or guys_parties.conflict(p) then raise exception 'Ready unavailable'; end if;
  update guys_parties.members set ready=p_ready where player_id=me;
 elsif boss is distinct from me then raise exception 'Leader required';
 elsif p_action='invite' then
  if p_peer is null or p_peer=me then raise exception 'Invalid player'; end if;
  perform pg_advisory_xact_lock(k) from (select distinct hashtextextended(least(p_peer,m.player_id)::text||greatest(p_peer,m.player_id)::text,0) k from guys_parties.members m where m.party_id=p order by k) locks;
  if not guys_parties.friends(me,p_peer) or guys_parties.conflict(p) or exists(select 1 from guys_parties.members m where m.party_id=p and guys_parties.blocked(p_peer,m.player_id)) then raise exception 'Friendship required or interaction unavailable'; end if;
  if exists(select 1 from guys_parties.members where player_id=p_peer) then raise exception 'Player already in a party'; end if;
  if (select count(*) from guys_parties.members where party_id=p)>=4 then raise exception 'Party full'; end if;
  if exists(select 1 from guys_parties.invites where party_id=p and recipient=p_peer and created_at>t-interval '30 seconds') then raise exception 'Wait before inviting again'; end if;
  if (select count(*) from guys_parties.invites where party_id=p and not declined and expires_at>t and recipient<>p_peer)>=8 then raise exception 'Too many pending invitations'; end if;
  delete from guys_parties.invites where party_id=p and expires_at<=t;
  insert into guys_parties.invites(party_id,recipient,inviter,created_at,expires_at) values(p,p_peer,me,t,t+interval '10 minutes')
  on conflict(party_id,recipient) do update set inviter=excluded.inviter,created_at=excluded.created_at,expires_at=excluded.expires_at,declined=false;
 elsif p_action='revoke' then
  update guys_parties.invites set declined=true where party_id=p and recipient=p_peer and not declined;
 elsif p_action='kick' then
  if p_peer is null or p_peer=me then raise exception 'Invalid player'; end if;
  delete from guys_parties.members where party_id=p and player_id=p_peer;
  if not found then raise exception 'Not a member'; end if;
  perform guys_parties.clear_room(p);
 elsif p_action='unshare' then
  perform guys_parties.clear_room(p);
 elsif p_action='disband' then
  delete from guys_parties.parties where id=p;
 else raise exception 'Unknown party action'; end if;
end $$;
-- Only the authenticated game server can publish a room that it actually created.
create function guys_parties.publish_room(p_player uuid,p_party uuid,p_room text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(1402,1);
 if p_player is null or p_party is null or p_room is null or p_room !~ '^[A-Za-z0-9_-]{1,80}$'
  or guys_parties.leader(p_party) is distinct from p_player or guys_parties.conflict(p_party) then raise exception 'Room unavailable'; end if;
 update guys_parties.parties set room_code=p_room,room_until=clock_timestamp()+interval '30 minutes',shared_by=p_player where id=p_party;
end $$;
create function guys_parties.close_room(p_party uuid,p_room text) returns void language sql security definer set search_path='' as $$
 update guys_parties.parties set room_code=null,room_until=null,shared_by=null where id=p_party and room_code=p_room
$$;
revoke all on all functions in schema guys_parties from public,anon,authenticated;
grant usage on schema guys_parties to service_role;
grant execute on function guys_parties.publish_room(uuid,uuid,text),guys_parties.close_room(uuid,text) to service_role;
grant execute on function guys_parties.read_state(),guys_parties.act(text,uuid,uuid,text,boolean) to authenticated;
-- Public wrappers are invoker, not definer. Private tables are never directly accessible.
create function public.party_state() returns jsonb language sql stable security invoker set search_path='' as $$select guys_parties.read_state()$$;
create function public.party_action(p_action text,p_peer uuid default null,p_party uuid default null,p_room text default null,p_ready boolean default null) returns void language sql security invoker set search_path='' as $$select guys_parties.act(p_action,p_peer,p_party,p_room,p_ready)$$;
revoke all on function public.party_state(),public.party_action(text,uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.party_state(),public.party_action(text,uuid,uuid,text,boolean) to authenticated;
create function public.party_publish_room(p_player uuid,p_party uuid,p_room text) returns void language sql security invoker set search_path='' as $$select guys_parties.publish_room(p_player,p_party,p_room)$$;
revoke all on function public.party_publish_room(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.party_publish_room(uuid,uuid,text) to service_role;
create function public.party_close_room(p_party uuid,p_room text) returns void language sql security invoker set search_path='' as $$select guys_parties.close_room(p_party,p_room)$$;
revoke all on function public.party_close_room(uuid,text) from public,anon,authenticated;
grant execute on function public.party_close_room(uuid,text) to service_role;
commit;
