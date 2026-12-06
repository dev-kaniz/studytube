-- StudyTube core schema (additive; safe on an empty project).
create extension if not exists pgcrypto;
do $$ begin
  create type public.video_type as enum ('video','short','live','upcoming','past_live');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '', avatar_url text,
 locale text not null default 'en', theme text not null default 'dark' check(theme in ('dark','light','system')),
 timezone text not null default 'UTC', daily_goal_minutes integer not null default 60 check(daily_goal_minutes between 1 and 1440),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.channels (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 youtube_channel_id text not null, title text not null, description text not null default '', custom_url text,
 thumbnail_url text not null default '', country text, uploads_playlist_id text, subscriber_count bigint,
 video_count bigint, view_count bigint, last_synced_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,youtube_channel_id)
);
create table if not exists public.playlists (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 channel_id uuid references public.channels(id) on delete set null, youtube_playlist_id text, title text not null,
 description text not null default '', thumbnail_url text not null default '', item_count integer not null default 0 check(item_count>=0),
 is_saved boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,youtube_playlist_id)
);
create table if not exists public.videos (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 channel_id uuid references public.channels(id) on delete set null, playlist_id uuid references public.playlists(id) on delete set null,
 youtube_video_id text not null, title text not null, description text not null default '', thumbnail_url text not null default '',
 published_at timestamptz, duration_seconds integer check(duration_seconds is null or duration_seconds>=0),
 video_type public.video_type not null default 'video', view_count bigint, like_count bigint, comment_count bigint,
 tags text[] not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,youtube_video_id)
);
create table if not exists public.watch_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid not null references public.videos(id) on delete cascade, position_seconds integer not null default 0 check(position_seconds>=0),
 duration_seconds integer check(duration_seconds is null or duration_seconds>=0), watched_seconds integer not null default 0 check(watched_seconds>=0),
 completed boolean not null default false, started_at timestamptz not null default now(),
 last_watched_at timestamptz not null default now(), completed_at timestamptz, unique(user_id,video_id)
);
create table if not exists public.notes (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid not null references public.videos(id) on delete cascade, content text not null,
 timestamp_seconds integer check(timestamp_seconds is null or timestamp_seconds>=0), is_pinned boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.bookmarks (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid not null references public.videos(id) on delete cascade,
 timestamp_seconds integer check(timestamp_seconds is null or timestamp_seconds>=0), label text not null default '',
 created_at timestamptz not null default now(), unique(user_id,video_id,timestamp_seconds)
);
create table if not exists public.tags (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, color text not null default '#8b5cf6', created_at timestamptz not null default now(), unique(user_id,name)
);
create table if not exists public.video_tags (
 user_id uuid not null references auth.users(id) on delete cascade, video_id uuid not null references public.videos(id) on delete cascade,
 tag_id uuid not null references public.tags(id) on delete cascade, created_at timestamptz not null default now(),
 primary key(user_id,video_id,tag_id)
);
create table if not exists public.study_goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 goal_date date not null, target_minutes integer not null default 60 check(target_minutes between 1 and 1440),
 completed_minutes integer not null default 0 check(completed_minutes>=0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,goal_date)
);
create table if not exists public.sessions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid references public.videos(id) on delete set null, started_at timestamptz not null default now(),
 ended_at timestamptz, duration_seconds integer not null default 0 check(duration_seconds>=0),
 focus_score integer check(focus_score is null or focus_score between 0 and 100), created_at timestamptz not null default now()
);

create index if not exists channels_user_idx on public.channels(user_id);
create index if not exists playlists_user_idx on public.playlists(user_id);
create index if not exists videos_user_published_idx on public.videos(user_id,published_at desc);
create index if not exists videos_channel_idx on public.videos(channel_id);
create index if not exists watch_history_user_recent_idx on public.watch_history(user_id,last_watched_at desc);
create index if not exists notes_user_video_idx on public.notes(user_id,video_id,created_at desc);
create index if not exists bookmarks_user_idx on public.bookmarks(user_id,created_at desc);
create index if not exists tags_user_idx on public.tags(user_id);
create index if not exists video_tags_tag_idx on public.video_tags(tag_id);
create index if not exists goals_user_date_idx on public.study_goals(user_id,goal_date desc);
create index if not exists sessions_user_started_idx on public.sessions(user_id,started_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
do $$ declare t text; begin
 foreach t in array array['profiles','channels','playlists','videos','notes','study_goals'] loop
  execute format('drop trigger if exists set_updated_at on public.%I',t);
  execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t);
 end loop;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id,display_name)
 values(new.id,coalesce(new.raw_user_meta_data->>'display_name',split_part(coalesce(new.email,''),'@',1)))
 on conflict(id) do nothing;
 return new;
end; $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_studytube on auth.users;
create trigger on_auth_user_created_studytube after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.channels enable row level security;
alter table public.playlists enable row level security;
alter table public.videos enable row level security;
alter table public.watch_history enable row level security;
alter table public.notes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.tags enable row level security;
alter table public.video_tags enable row level security;
alter table public.study_goals enable row level security;
alter table public.sessions enable row level security;
do $$ declare t text; begin
 foreach t in array array['profiles','channels','playlists','videos','watch_history','notes','bookmarks','tags','video_tags','study_goals','sessions'] loop
  execute format('drop policy if exists "Users manage own rows" on public.%I',t);
  if t='profiles' then
   execute 'create policy "Users manage own rows" on public.profiles for all to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id)';
  else
   execute format('create policy "Users manage own rows" on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
  end if;
 end loop;
end $$;
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.profiles,public.channels,public.playlists,public.videos,public.watch_history,public.notes,public.bookmarks,public.tags,public.video_tags,public.study_goals,public.sessions to authenticated;
