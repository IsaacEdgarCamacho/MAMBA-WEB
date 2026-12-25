create extension if not exists pgcrypto
  with schema extensions;

create extension if not exists pg_trgm
  with schema extensions;

create table public.songs (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null,
  artist text,
  genre text,
  category text,
  musical_key text,
  tuning text not null default 'E A D G B E',
  capo integer,
  chordpro_content text not null,
  status text not null default 'draft',
  is_demo boolean not null default false,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint songs_title_not_blank check (btrim(title) <> ''),
  constraint songs_chordpro_not_blank check (btrim(chordpro_content) <> ''),
  constraint songs_capo_non_negative check (capo is null or capo >= 0),
  constraint songs_status_valid check (status in ('draft', 'published', 'archived'))
);

create index songs_status_created_at_idx
  on public.songs (status, created_at desc);

create index songs_created_at_idx
  on public.songs (created_at desc);

create index songs_title_idx
  on public.songs (title);

create index songs_title_trgm_idx
  on public.songs using gin (title extensions.gin_trgm_ops);

create index songs_artist_idx
  on public.songs (artist);

create index songs_category_idx
  on public.songs (category);

create index songs_genre_idx
  on public.songs (genre);

create index songs_created_by_idx
  on public.songs (created_by);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users as admin
    where admin.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.set_songs_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_songs_updated_at() from public;
revoke all on function public.set_songs_updated_at() from anon;
revoke all on function public.set_songs_updated_at() from authenticated;

create trigger songs_set_updated_at
before update on public.songs
for each row
execute function public.set_songs_updated_at();

create or replace function public.preserve_songs_created_by()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function public.preserve_songs_created_by() from public;
revoke all on function public.preserve_songs_created_by() from anon;
revoke all on function public.preserve_songs_created_by() from authenticated;

create trigger songs_preserve_created_by
before update on public.songs
for each row
execute function public.preserve_songs_created_by();

alter table public.songs enable row level security;
alter table public.admin_users enable row level security;

create policy "Published songs are readable by anonymous visitors"
on public.songs
for select
to anon
using (status = 'published');

create policy "Published songs are readable by authenticated users"
on public.songs
for select
to authenticated
using (status = 'published');

create policy "Administrators can read all songs"
on public.songs
for select
to authenticated
using (public.is_admin());

create policy "Administrators can insert songs"
on public.songs
for insert
to authenticated
with check (
  public.is_admin()
  and created_by = auth.uid()
);

create policy "Administrators can update songs"
on public.songs
for update
to authenticated
using (public.is_admin())
with check (
  public.is_admin()
);

create policy "Administrators can delete songs"
on public.songs
for delete
to authenticated
using (public.is_admin());

revoke all on table public.songs from anon;
revoke all on table public.songs from authenticated;
revoke all on table public.admin_users from anon;
revoke all on table public.admin_users from authenticated;

grant select on table public.songs to anon;
grant select on table public.songs to authenticated;
grant insert (
  title,
  artist,
  genre,
  category,
  musical_key,
  tuning,
  capo,
  chordpro_content,
  status,
  is_demo
) on table public.songs to authenticated;
grant update (
  title,
  artist,
  genre,
  category,
  musical_key,
  tuning,
  capo,
  chordpro_content,
  status,
  is_demo
) on table public.songs to authenticated;
grant delete on table public.songs to authenticated;
