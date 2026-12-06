-- Daily watched-time ledger for accurate study goals and weekly analytics.
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  session_date date not null,
  watched_seconds integer not null default 0 check (watched_seconds >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, video_id, session_date)
);

create index if not exists study_sessions_user_date_idx
  on public.study_sessions (user_id, session_date desc);
create index if not exists study_sessions_video_id_idx
  on public.study_sessions (video_id);

alter table public.study_sessions enable row level security;
drop policy if exists "Users manage own rows" on public.study_sessions;
create policy "Users manage own rows" on public.study_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.study_sessions to authenticated;
