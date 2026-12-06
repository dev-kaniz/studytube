-- Keep the user's saved library state on the canonical videos table.
-- Additive migration: does not delete or rewrite existing user data.
alter table public.videos
  add column if not exists is_saved boolean not null default false;

create index if not exists videos_user_saved_idx
  on public.videos (user_id, is_saved, created_at desc);

-- Cover foreign-key lookup paths reported by the Supabase performance advisor.
create index if not exists bookmarks_video_id_idx on public.bookmarks (video_id);
create index if not exists notes_video_id_idx on public.notes (video_id);
create index if not exists playlists_channel_id_idx on public.playlists (channel_id);
create index if not exists sessions_video_id_idx on public.sessions (video_id);
create index if not exists video_tags_video_id_idx on public.video_tags (video_id);
create index if not exists videos_playlist_id_idx on public.videos (playlist_id);
create index if not exists watch_history_video_id_idx on public.watch_history (video_id);
