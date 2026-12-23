begin;
create table public.studio_admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table public.studio_releases(game_id text not null, version text not null, primary key(game_id,version));
insert into public.studio_releases values ('player-test','1.0.0'),('player-test','1.1.0');
create table public.studio_publications(game_id text primary key, version text not null, foreign key(game_id,version) references public.studio_releases(game_id,version));
insert into public.studio_publications values ('player-test','1.1.0');
create table public.studio_audit(id bigint generated always as identity primary key, actor uuid, game_id text not null, version text not null, created_at timestamptz not null default now());
create table public.store_catalog(id text primary key, name text not null, name_ar text not null, price_minor integer not null check(price_minor>=0), currency text not null default 'SAR', kind text not null check(kind in ('cosmetic','subscription')), visible boolean not null default false);
insert into public.store_catalog(id,name,name_ar,price_minor,kind,visible) values ('plus','GUYS Plus','GUYS Plus',1999,'subscription',true),('neon-frame','Neon profile frame','إطار نيون للملف الشخصي',499,'cosmetic',true);
alter table public.studio_admins enable row level security;
alter table public.studio_releases enable row level security;
alter table public.studio_publications enable row level security;
alter table public.studio_audit enable row level security;
alter table public.store_catalog enable row level security;
revoke all on public.studio_admins,public.studio_releases,public.studio_publications,public.studio_audit,public.store_catalog from public,anon,authenticated;
grant select on public.studio_publications,public.store_catalog to anon,authenticated;
create policy publication_read on public.studio_publications for select using(true);
create policy store_read on public.store_catalog for select using(visible);
create function public.studio_is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.studio_admins where user_id=auth.uid()) $$;
create function public.studio_publish(p_game text,p_version text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Forbidden'; end if;
 insert into public.studio_publications values(p_game,p_version) on conflict(game_id) do update set version=excluded.version;
 insert into public.studio_audit(actor,game_id,version) values(auth.uid(),p_game,p_version);
end $$;
create function public.studio_metrics() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.studio_is_admin() then raise exception 'Forbidden'; end if;
 return jsonb_build_object('accounts',(select count(*) from public.profiles),'matches',(select count(*) from public.competitive_results),'ranked_players',(select count(*) from public.competitive_stats),'publications',(select count(*) from public.studio_publications));
end $$;
revoke all on function public.studio_is_admin(),public.studio_publish(text,text),public.studio_metrics() from public,anon,authenticated;
grant execute on function public.studio_is_admin(),public.studio_publish(text,text),public.studio_metrics() to authenticated;
commit;
