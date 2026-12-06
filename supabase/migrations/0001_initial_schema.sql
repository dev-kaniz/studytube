create extension if not exists pgcrypto;

create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  youtube_id text not null,
  title text not null,
  channel_title text not null default '',
  thumbnail_url text not null default '',
  description text not null default '',
  published_at timestamptz,
  item_type text not null default 'video' check (item_type in ('video','short','live','playlist','channel')),
  status text not null default 'unwatched' check (status in ('unwatched','in_progress','completed')),
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, youtube_id)
);

create index if not exists library_items_user_created_idx on public.library_items(user_id, created_at desc);
create index if not exists library_items_user_status_idx on public.library_items(user_id, status);

alter table public.library_items enable row level security;
create policy "Users can read their own library" on public.library_items for select using (auth.uid() = user_id);
create policy "Users can add to their own library" on public.library_items for insert with check (auth.uid() = user_id);
create policy "Users can update their own library" on public.library_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete their own library" on public.library_items for delete using (auth.uid() = user_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger library_items_updated_at before update on public.library_items
for each row execute function public.set_updated_at();