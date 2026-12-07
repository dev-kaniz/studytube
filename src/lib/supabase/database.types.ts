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
      [_ in never]: never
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
