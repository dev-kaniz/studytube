export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bookmarks: {
        Row: {
          created_at: string
          id: string
          label: string
          timestamp_seconds: number | null
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          timestamp_seconds?: number | null
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          timestamp_seconds?: number | null
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarks_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          country: string | null
          created_at: string
          custom_url: string | null
          description: string
          id: string
          last_synced_at: string | null
          subscriber_count: number | null
          thumbnail_url: string
          title: string
          updated_at: string
          uploads_playlist_id: string | null
          user_id: string
          video_count: number | null
          view_count: number | null
          youtube_channel_id: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          custom_url?: string | null
          description?: string
          id?: string
          last_synced_at?: string | null
          subscriber_count?: number | null
          thumbnail_url?: string
          title: string
          updated_at?: string
          uploads_playlist_id?: string | null
          user_id: string
          video_count?: number | null
          view_count?: number | null
          youtube_channel_id: string
        }
        Update: {
          country?: string | null
          created_at?: string
          custom_url?: string | null
          description?: string
          id?: string
          last_synced_at?: string | null
          subscriber_count?: number | null
          thumbnail_url?: string
          title?: string
          updated_at?: string
          uploads_playlist_id?: string | null
          user_id?: string
          video_count?: number | null
          view_count?: number | null
          youtube_channel_id?: string
        }
        Relationships: []
      }
      ff_achievement_catalog: {
        Row: {
          code: string
          created_at: string
          description_bn: string
          description_en: string
          title_bn: string
          title_en: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description_bn: string
          description_en: string
          title_bn: string
          title_en: string
        }
        Update: {
          code?: string
          created_at?: string
          description_bn?: string
          description_en?: string
          title_bn?: string
          title_en?: string
        }
        Relationships: []
      }
      ff_achievements: {
        Row: {
          achievement_code: string
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_code: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          achievement_code?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ff_achievements_achievement_code_fkey"
            columns: ["achievement_code"]
            isOneToOne: false
            referencedRelation: "ff_achievement_catalog"
            referencedColumns: ["code"]
          },
        ]
      }
      ff_daily_stats: {
        Row: {
          completed_sessions: number
          focus_seconds: number
          stat_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_sessions?: number
          focus_seconds?: number
          stat_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_sessions?: number
          focus_seconds?: number
          stat_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ff_favorites: {
        Row: {
          created_at: string
          id: string
          thumbnail_url: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          thumbnail_url?: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          thumbnail_url?: string
          title?: string
          user_id?: string
          youtube_video_id?: string
        }
        Relationships: []
      }
      ff_playlist_videos: {
        Row: {
          created_at: string
          playlist_id: string
          position: number
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          playlist_id: string
          position?: number
          video_id: string
        }
        Update: {
          created_at?: string
          playlist_id?: string
          position?: number
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ff_playlist_videos_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "ff_playlists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ff_playlist_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "ff_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      ff_playlists: {
        Row: {
          created_at: string
          description: string
          id: string
          title: string
          updated_at: string
          user_id: string
          visibility: string
          youtube_playlist_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          title: string
          updated_at?: string
          user_id: string
          visibility?: string
          youtube_playlist_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
          visibility?: string
          youtube_playlist_id?: string | null
        }
        Relationships: []
      }
      ff_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          locale: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          locale?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          locale?: string
          updated_at?: string
        }
        Relationships: []
      }
      ff_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ff_queue_items: {
        Row: {
          created_at: string
          id: string
          position: number
          thumbnail_url: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number
          thumbnail_url?: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          thumbnail_url?: string
          title?: string
          user_id?: string
          youtube_video_id?: string
        }
        Relationships: []
      }
      ff_sessions: {
        Row: {
          completed: boolean
          created_at: string
          ended_at: string | null
          focus_seconds: number
          id: string
          planned_seconds: number
          session_type: string
          started_at: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          focus_seconds?: number
          id?: string
          planned_seconds: number
          session_type?: string
          started_at?: string
          subject?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          focus_seconds?: number
          id?: string
          planned_seconds?: number
          session_type?: string
          started_at?: string
          subject?: string
          user_id?: string
        }
        Relationships: []
      }
      ff_settings: {
        Row: {
          accent: string
          break_minutes: number
          daily_goal_minutes: number
          focus_minutes: number
          locale: string
          notifications_enabled: boolean
          sound_enabled: boolean
          theme: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          break_minutes?: number
          daily_goal_minutes?: number
          focus_minutes?: number
          locale?: string
          notifications_enabled?: boolean
          sound_enabled?: boolean
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accent?: string
          break_minutes?: number
          daily_goal_minutes?: number
          focus_minutes?: number
          locale?: string
          notifications_enabled?: boolean
          sound_enabled?: boolean
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ff_videos: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          thumbnail_url: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          thumbnail_url?: string
          title: string
          user_id: string
          youtube_video_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          thumbnail_url?: string
          title?: string
          user_id?: string
          youtube_video_id?: string
        }
        Relationships: []
      }
      job_exam_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string
          correct_count: number
          created_at: string
          exam_mode: string
          exam_title: string
          final_score: number
          id: string
          negative_marks: number
          raw_score: number
          skipped_count: number
          time_taken_seconds: number
          total_questions: number
          user_id: string
          wrong_count: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string
          correct_count?: number
          created_at?: string
          exam_mode?: string
          exam_title?: string
          final_score?: number
          id?: string
          negative_marks?: number
          raw_score?: number
          skipped_count?: number
          time_taken_seconds?: number
          total_questions: number
          user_id: string
          wrong_count?: number
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string
          correct_count?: number
          created_at?: string
          exam_mode?: string
          exam_title?: string
          final_score?: number
          id?: string
          negative_marks?: number
          raw_score?: number
          skipped_count?: number
          time_taken_seconds?: number
          total_questions?: number
          user_id?: string
          wrong_count?: number
        }
        Relationships: []
      }
      job_exam_registrations: {
        Row: {
          exam_id: string
          registered_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          exam_id: string
          registered_at?: string
          user_id: string
        }
        Update: {
          exam_id?: string
          registered_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_exam_registrations_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "job_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      job_exams: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          duration_minutes: number
          ends_at: string
          exam_category: string
          id: string
          max_participants: number | null
          negative_mark: number
          question_ids: string[]
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          duration_minutes?: number
          ends_at: string
          exam_category?: string
          id?: string
          max_participants?: number | null
          negative_mark?: number
          question_ids?: string[]
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          duration_minutes?: number
          ends_at?: string
          exam_category?: string
          id?: string
          max_participants?: number | null
          negative_mark?: number
          question_ids?: string[]
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_question_bookmarks: {
        Row: {
          created_at: string
          question_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_question_bookmarks_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "job_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      job_questions: {
        Row: {
          answer_index: number
          created_at: string
          difficulty: string
          exam_year: number | null
          explanation: string
          id: string
          is_published: boolean
          options: NonNullable<Json>
          question: string
          source_label: string
          subject: string
          tags: string[]
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_index: number
          created_at?: string
          difficulty?: string
          exam_year?: number | null
          explanation?: string
          id?: string
          is_published?: boolean
          options: NonNullable<Json>
          question: string
          source_label?: string
          subject: string
          tags?: string[]
          topic?: string
          updated_at?: string
        }
        Update: {
          answer_index?: number
          created_at?: string
          difficulty?: string
          exam_year?: number | null
          explanation?: string
          id?: string
          is_published?: boolean
          options?: NonNullable<Json>
          question?: string
          source_label?: string
          subject?: string
          tags?: string[]
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      job_resources: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          exam_name: string
          file_url: string
          id: string
          is_published: boolean
          published_year: number | null
          resource_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          exam_name?: string
          file_url: string
          id?: string
          is_published?: boolean
          published_year?: number | null
          resource_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          exam_name?: string
          file_url?: string
          id?: string
          is_published?: boolean
          published_year?: number | null
          resource_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          timestamp_seconds: number | null
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          timestamp_seconds?: number | null
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          timestamp_seconds?: number | null
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          channel_id: string | null
          created_at: string
          description: string
          id: string
          is_saved: boolean
          item_count: number
          thumbnail_url: string
          title: string
          updated_at: string
          user_id: string
          youtube_playlist_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          created_at?: string
          description?: string
          id?: string
          is_saved?: boolean
          item_count?: number
          thumbnail_url?: string
          title: string
          updated_at?: string
          user_id: string
          youtube_playlist_id?: string | null
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          description?: string
          id?: string
          is_saved?: boolean
          item_count?: number
          thumbnail_url?: string
          title?: string
          updated_at?: string
          user_id?: string
          youtube_playlist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "playlists_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          daily_goal_minutes: number
          display_name: string
          id: string
          locale: string
          role: string
          theme: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          daily_goal_minutes?: number
          display_name?: string
          id: string
          locale?: string
          role?: string
          theme?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          daily_goal_minutes?: number
          display_name?: string
          id?: string
          locale?: string
          role?: string
          theme?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          duration_seconds: number
          ended_at: string | null
          focus_score: number | null
          id: string
          started_at: string
          user_id: string
          video_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          focus_score?: number | null
          id?: string
          started_at?: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          focus_score?: number | null
          id?: string
          started_at?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      study_goals: {
        Row: {
          completed_minutes: number
          created_at: string
          goal_date: string
          id: string
          target_minutes: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_minutes?: number
          created_at?: string
          goal_date: string
          id?: string
          target_minutes?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_minutes?: number
          created_at?: string
          goal_date?: string
          id?: string
          target_minutes?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      study_sessions: {
        Row: {
          id: string
          session_date: string
          updated_at: string
          user_id: string
          video_id: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          session_date: string
          updated_at?: string
          user_id: string
          video_id: string
          watched_seconds?: number
        }
        Update: {
          id?: string
          session_date?: string
          updated_at?: string
          user_id?: string
          video_id?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      video_tags: {
        Row: {
          created_at: string
          tag_id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          tag_id: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          tag_id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_tags_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          channel_id: string | null
          comment_count: number | null
          created_at: string
          description: string
          duration_seconds: number | null
          id: string
          is_saved: boolean
          like_count: number | null
          playlist_id: string | null
          playlist_position: number | null
          published_at: string | null
          tags: string[]
          thumbnail_url: string
          title: string
          updated_at: string
          user_id: string
          video_type: Database["public"]["Enums"]["video_type"]
          view_count: number | null
          youtube_video_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          comment_count?: number | null
          created_at?: string
          description?: string
          duration_seconds?: number | null
          id?: string
          is_saved?: boolean
          like_count?: number | null
          playlist_id?: string | null
          playlist_position?: number | null
          published_at?: string | null
          tags?: string[]
          thumbnail_url?: string
          title: string
          updated_at?: string
          user_id: string
          video_type?: Database["public"]["Enums"]["video_type"]
          view_count?: number | null
          youtube_video_id: string
        }
        Update: {
          channel_id?: string | null
          comment_count?: number | null
          created_at?: string
          description?: string
          duration_seconds?: number | null
          id?: string
          is_saved?: boolean
          like_count?: number | null
          playlist_id?: string | null
          playlist_position?: number | null
          published_at?: string | null
          tags?: string[]
          thumbnail_url?: string
          title?: string
          updated_at?: string
          user_id?: string
          video_type?: Database["public"]["Enums"]["video_type"]
          view_count?: number | null
          youtube_video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          completed: boolean
          completed_at: string | null
          duration_seconds: number | null
          id: string
          last_watched_at: string
          position_seconds: number
          started_at: string
          user_id: string
          video_id: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          duration_seconds?: number | null
          id?: string
          last_watched_at?: string
          position_seconds?: number
          started_at?: string
          user_id: string
          video_id: string
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          duration_seconds?: number | null
          id?: string
          last_watched_at?: string
          position_seconds?: number
          started_at?: string
          user_id?: string
          video_id?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ff_cleanup_old_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ff_consume_rate_limit: {
        Args: { p_bucket: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      ff_get_streak_calendar: {
        Args: { p_year: number }
        Returns: {
          day: string
          focus_minutes: number
        }[]
      }
      ff_get_top_subjects: {
        Args: { p_limit?: number }
        Returns: {
          subject: string
          total_minutes: number
        }[]
      }
      ff_get_user_stats: { Args: { p_period?: string }; Returns: Json }
      get_job_leaderboard: {
        Args: { limit_count?: number }
        Returns: {
          best_score: number
          display_name: string
          exams_completed: number
          rank: number
          total_score: number
        }[]
      }
      is_job_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      video_type: "video" | "short" | "live" | "upcoming" | "past_live"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      video_type: ["video", "short", "live", "upcoming", "past_live"],
    },
  },
} as const
