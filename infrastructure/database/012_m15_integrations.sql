-- Opt-in SDK cloud storage per reviewed game. No competitive write grants.
begin;
create table public.game_sdk_integrations(
 game_id text primary key check(game_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
 saves_enabled boolean not null default false
);
alter table public.game_sdk_integrations enable row level security;
revoke all on public.game_sdk_integrations from public,anon,authenticated;
grant select on public.game_sdk_integrations to anon,authenticated;
grant select,insert,update on public.game_sdk_integrations to service_role;
create policy integration_read on public.game_sdk_integrations for select to anon,authenticated using(true);
insert into public.game_sdk_integrations values('player-test',true);
alter table public.game_saves drop constraint game_saves_game_id_check;
alter table public.game_saves add constraint game_saves_game_fk foreign key(game_id) references public.game_sdk_integrations(game_id);
-- Existing arbitrary save keys remain readable; new writes have a fixed 18-key budget per game.
-- User-editable saves are never authoritative match results.
drop policy own_saves on public.game_saves;
create policy sdk_save_read on public.game_saves for select to authenticated using((select auth.uid())=player_id);
create policy sdk_save_insert on public.game_saves for insert to authenticated with check(
 (select auth.uid())=player_id and (save_key in('settings','progress') or save_key ~ '^slot-([1-9]|1[0-6])$')
 and exists(select 1 from public.game_sdk_integrations g where g.game_id=game_saves.game_id and g.saves_enabled));
create policy sdk_save_update on public.game_saves for update to authenticated using((select auth.uid())=player_id) with check(
 (select auth.uid())=player_id and (save_key in('settings','progress') or save_key ~ '^slot-([1-9]|1[0-6])$')
 and exists(select 1 from public.game_sdk_integrations g where g.game_id=game_saves.game_id and g.saves_enabled));
-- No move/rename through direct REST update. PostgREST upsert sends key columns, so keep
-- UPDATE grants intact but reject any changes to the primary key in a non-definer trigger.
create function public.sdk_save_identity_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (new.player_id,new.game_id,new.save_key) is distinct from (old.player_id,old.game_id,old.save_key) then raise exception 'Save identity is immutable';end if;
 return new;
end $$;
revoke all on function public.sdk_save_identity_guard() from public,anon,authenticated;
create trigger sdk_save_identity before update on public.game_saves for each row execute function public.sdk_save_identity_guard();
create index sdk_game_saves_game on public.game_saves(game_id);
grant select,insert on public.studio_releases to service_role;
grant select on public.studio_releases to authenticated;
create policy studio_release_read on public.studio_releases for select to authenticated using((select public.studio_is_admin()));
commit;
