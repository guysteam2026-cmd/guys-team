begin;
create table public.friendships (sender uuid references public.profiles(id) on delete cascade, recipient uuid references public.profiles(id) on delete cascade, accepted boolean not null default false, primary key(sender,recipient), check(sender<>recipient));
create unique index friendship_pair on public.friendships(least(sender,recipient),greatest(sender,recipient));
create table public.blocks (owner uuid references public.profiles(id) on delete cascade, target uuid references public.profiles(id) on delete cascade, primary key(owner,target), check(owner<>target));
create table public.social_messages (id bigint generated always as identity primary key, sender uuid not null references public.profiles(id) on delete cascade, recipient uuid not null references public.profiles(id) on delete cascade, body text not null check(char_length(trim(body)) between 1 and 500), kind text not null default 'chat' check(kind in ('chat','invite')), created_at timestamptz not null default now());
create table public.social_reports (id bigint generated always as identity primary key, reporter uuid not null references public.profiles(id) on delete cascade, message_id bigint references public.social_messages(id) on delete set null, reason text not null check(char_length(trim(reason)) between 1 and 500), created_at timestamptz not null default now());
create unique index report_once on public.social_reports(reporter,message_id);
create index social_messages_pair on public.social_messages(sender,recipient,created_at desc);
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.social_messages enable row level security;
alter table public.social_reports enable row level security;
revoke all on public.friendships,public.blocks,public.social_messages,public.social_reports from anon,authenticated;
grant select on public.friendships,public.blocks,public.social_messages to authenticated;
create policy friendship_read on public.friendships for select to authenticated using(auth.uid() in(sender,recipient));
create policy block_read on public.blocks for select to authenticated using(auth.uid()=owner);
create policy message_read on public.social_messages for select to authenticated using(auth.uid() in(sender,recipient));
-- All writes go through one authenticated RPC. Pair locks serialize block/send/request races.
create function public.social_action(action text, peer uuid, content text default '', message_id bigint default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid();
begin
 if me is null or peer is null or me=peer then raise exception 'Invalid identity'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(me,peer)::text || greatest(me,peer)::text,0));
 if action='block' then
 insert into public.blocks values(me,peer) on conflict do nothing;
 delete from public.friendships where (sender=me and recipient=peer) or (sender=peer and recipient=me);
 elsif action='unblock' then delete from public.blocks where owner=me and target=peer;
 elsif action='remove' then delete from public.friendships where (sender=me and recipient=peer) or (sender=peer and recipient=me);
 elsif action='report' then
 if not exists(select 1 from public.social_messages m where m.id=social_action.message_id and m.recipient=me and m.sender=peer) then raise exception 'Invalid message'; end if;
 insert into public.social_reports(reporter,message_id,reason) values(me,message_id,content) on conflict do nothing;
 else
 if exists(select 1 from public.blocks where (owner=me and target=peer) or (owner=peer and target=me)) then raise exception 'Interaction unavailable'; end if;
 if action='request' then insert into public.friendships(sender,recipient) values(me,peer) on conflict do nothing;
 elsif action='accept' then update public.friendships set accepted=true where sender=peer and recipient=me;
 elsif action in ('chat','invite') then
 if not exists(select 1 from public.friendships where accepted and ((sender=me and recipient=peer) or (sender=peer and recipient=me))) then raise exception 'Friendship required'; end if;
 if (select count(*) from public.social_messages where sender=me and recipient=peer and created_at>now()-interval '10 seconds')>=8 then raise exception 'Slow down'; end if;
 if action='invite' and content !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'Invalid room code'; end if;
 insert into public.social_messages(sender,recipient,body,kind) values(me,peer,trim(content),action);
 else raise exception 'Unknown action'; end if;
 end if;
end $$;
revoke all on function public.social_action(text,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.social_action(text,uuid,text,bigint) to authenticated;
commit;
