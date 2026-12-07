ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS playlist_position integer;

CREATE INDEX IF NOT EXISTS videos_user_playlist_position_idx
  ON public.videos (user_id, playlist_id, playlist_position);
