export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert = Partial<Row>, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      library_items: Table<{ id: string; user_id: string; youtube_id: string; title: string; channel_title: string; thumbnail_url: string; description: string; published_at: string | null; item_type: "video" | "short" | "live" | "playlist" | "channel"; status: "unwatched" | "in_progress" | "completed"; position_seconds: number; duration_seconds: number | null; notes: string; created_at: string; updated_at: string }, { id?: string; user_id: string; youtube_id: string; title: string; channel_title?: string; thumbnail_url?: string; description?: string; published_at?: string | null; item_type?: "video" | "short" | "live" | "playlist" | "channel"; status?: "unwatched" | "in_progress" | "completed"; position_seconds?: number; duration_seconds?: number | null; notes?: string }>;
      profiles: Table<{ id: string; display_name: string; avatar_url: string | null; locale: string; theme: "dark" | "light" | "system"; timezone: string; daily_goal_minutes: number; created_at: string; updated_at: string }, { id: string; display_name?: string; avatar_url?: string | null; locale?: string; theme?: "dark" | "light" | "system"; timezone?: string; daily_goal_minutes?: number }>;
      channels: Table<{ id: string; user_id: string; youtube_channel_id: string; title: string; description: string; custom_url: string | null; thumbnail_url: string; country: string | null; uploads_playlist_id: string | null; subscriber_count: number | null; video_count: number | null; view_count: number | null; last_synced_at: string | null; created_at: string; updated_at: string }, { id?: string; user_id: string; youtube_channel_id: string; title: string; description?: string; custom_url?: string | null; thumbnail_url?: string; country?: string | null; uploads_playlist_id?: string | null; subscriber_count?: number | null; video_count?: number | null; view_count?: number | null; last_synced_at?: string | null }>;
      playlists: Table<{ id: string; user_id: string; channel_id: string | null; youtube_playlist_id: string | null; title: string; description: string; thumbnail_url: string; item_count: number; is_saved: boolean; created_at: string; updated_at: string }, { id?: string; user_id: string; channel_id?: string | null; youtube_playlist_id?: string | null; title: string; description?: string; thumbnail_url?: string; item_count?: number; is_saved?: boolean }>;
      videos: Table<{ id: string; user_id: string; channel_id: string | null; playlist_id: string | null; youtube_video_id: string; title: string; description: string; thumbnail_url: string; published_at: string | null; duration_seconds: number | null; video_type: "video" | "short" | "live" | "upcoming" | "past_live"; view_count: number | null; like_count: number | null; comment_count: number | null; tags: string[]; created_at: string; updated_at: string }, { id?: string; user_id: string; channel_id?: string | null; playlist_id?: string | null; youtube_video_id: string; title: string; description?: string; thumbnail_url?: string; published_at?: string | null; duration_seconds?: number | null; video_type?: "video" | "short" | "live" | "upcoming" | "past_live"; view_count?: number | null; like_count?: number | null; comment_count?: number | null; tags?: string[] }>;
      watch_history: Table<{ id: string; user_id: string; video_id: string; position_seconds: number; duration_seconds: number | null; watched_seconds: number; completed: boolean; started_at: string; last_watched_at: string; completed_at: string | null }, { id?: string; user_id: string; video_id: string; position_seconds?: number; duration_seconds?: number | null; watched_seconds?: number; completed?: boolean; started_at?: string; last_watched_at?: string; completed_at?: string | null }>;
      notes: Table<{ id: string; user_id: string; video_id: string; content: string; timestamp_seconds: number | null; is_pinned: boolean; created_at: string; updated_at: string }, { id?: string; user_id: string; video_id: string; content: string; timestamp_seconds?: number | null; is_pinned?: boolean }>;
      bookmarks: Table<{ id: string; user_id: string; video_id: string; timestamp_seconds: number | null; label: string; created_at: string }, { id?: string; user_id: string; video_id: string; timestamp_seconds?: number | null; label?: string }>;
      tags: Table<{ id: string; user_id: string; name: string; color: string; created_at: string }, { id?: string; user_id: string; name: string; color?: string }>;
      video_tags: Table<{ user_id: string; video_id: string; tag_id: string; created_at: string }, { user_id: string; video_id: string; tag_id: string }>;
      study_goals: Table<{ id: string; user_id: string; goal_date: string; target_minutes: number; completed_minutes: number; created_at: string; updated_at: string }, { id?: string; user_id: string; goal_date: string; target_minutes?: number; completed_minutes?: number }>;
      sessions: Table<{ id: string; user_id: string; video_id: string | null; started_at: string; ended_at: string | null; duration_seconds: number; focus_score: number | null; created_at: string }, { id?: string; user_id: string; video_id?: string | null; started_at?: string; ended_at?: string | null; duration_seconds?: number; focus_score?: number | null }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { video_type: "video" | "short" | "live" | "upcoming" | "past_live" };
    CompositeTypes: Record<string, never>;
  };
};
