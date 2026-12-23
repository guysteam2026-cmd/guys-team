begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Player' check (char_length(trim(display_name)) between 2 and 32),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update(display_name) on public.profiles to authenticated;
create policy profile_read_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profile_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create function public.create_player_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id) values(new.id) on conflict(id) do nothing;
 return new;
end; $$;
revoke all on function public.create_player_profile() from public, anon, authenticated;
create trigger guys_new_user after insert on auth.users for each row execute function public.create_player_profile();
insert into public.profiles(id) select id from auth.users on conflict(id) do nothing;
commit;
