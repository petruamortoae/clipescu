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
      achievements: {
        Row: {
          category: string
          code: string
          entry_text: string | null
          has_entry_condition: boolean
          indicator: string
          metric: string
          sort: number
          symbol: string | null
          thresholds: number[]
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          entry_text?: string | null
          has_entry_condition?: boolean
          indicator: string
          metric: string
          sort?: number
          symbol?: string | null
          thresholds: number[]
          title: string
        }
        Update: {
          category?: string
          code?: string
          entry_text?: string | null
          has_entry_condition?: boolean
          indicator?: string
          metric?: string
          sort?: number
          symbol?: string | null
          thresholds?: number[]
          title?: string
        }
        Relationships: []
      }
      artist_insights: {
        Row: {
          artist_slug: string
          company_id: string | null
          generated_at: string | null
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          artist_slug: string
          company_id?: string | null
          generated_at?: string | null
          summary: NonNullable<Json>
        }
        Update: {
          artist_slug?: string
          company_id?: string | null
          generated_at?: string | null
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "artist_insights_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_members: {
        Row: {
          campaign_id: string
          clipper_id: string
          decided_at: string | null
          joined_at: string | null
          note: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clipper_id: string
          decided_at?: string | null
          joined_at?: string | null
          note?: string | null
          status?: string
        }
        Update: {
          campaign_id?: string
          clipper_id?: string
          decided_at?: string | null
          joined_at?: string | null
          note?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_members_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_members_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_results: {
        Row: {
          campaign_id: string
          day: string
          id: string
          is_baseline: boolean
          value: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          day: string
          id?: string
          is_baseline?: boolean
          value: number
        }
        Update: {
          campaign_id?: string
          day?: string
          id?: string
          is_baseline?: boolean
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_results_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          allows_original: boolean
          artist_name: string
          artist_slug: string
          budget_ron: number
          campaign_points: number
          code: string
          company_id: string
          cover_url: string | null
          created_at: string | null
          daily_submission_cap: number
          description: string | null
          ends_at: string | null
          id: string
          max_paid_views_per_clip: number
          min_views_threshold: number
          rate_per_1k_ron: number
          requires_approval: boolean
          result_label: string
          rules: NonNullable<Json>
          starts_at: string | null
          status: Database["public"]["Enums"]["campaign_status_t"]
          title: string
          track_title: string | null
        }
        ComputedFields: never
        Insert: {
          allows_original?: boolean
          artist_name: string
          artist_slug?: string
          budget_ron?: number
          campaign_points?: number
          code: string
          company_id: string
          cover_url?: string | null
          created_at?: string | null
          daily_submission_cap?: number
          description?: string | null
          ends_at?: string | null
          id?: string
          max_paid_views_per_clip?: number
          min_views_threshold?: number
          rate_per_1k_ron?: number
          requires_approval?: boolean
          result_label?: string
          rules?: NonNullable<Json>
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status_t"]
          title: string
          track_title?: string | null
        }
        Update: {
          allows_original?: boolean
          artist_name?: string
          artist_slug?: string
          budget_ron?: number
          campaign_points?: number
          code?: string
          company_id?: string
          cover_url?: string | null
          created_at?: string | null
          daily_submission_cap?: number
          description?: string | null
          ends_at?: string | null
          id?: string
          max_paid_views_per_clip?: number
          min_views_threshold?: number
          rate_per_1k_ron?: number
          requires_approval?: boolean
          result_label?: string
          rules?: NonNullable<Json>
          starts_at?: string | null
          status?: Database["public"]["Enums"]["campaign_status_t"]
          title?: string
          track_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      clipper_achievements: {
        Row: {
          achievement_code: string
          clipper_id: string
          eligible: boolean
          tier: number
          tier_dates: NonNullable<Json>
          updated_at: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          achievement_code: string
          clipper_id: string
          eligible?: boolean
          tier?: number
          tier_dates?: NonNullable<Json>
          updated_at?: string | null
          value?: number
        }
        Update: {
          achievement_code?: string
          clipper_id?: string
          eligible?: boolean
          tier?: number
          tier_dates?: NonNullable<Json>
          updated_at?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "clipper_achievements_achievement_code_fkey"
            columns: ["achievement_code"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "clipper_achievements_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clipper_events: {
        Row: {
          clipper_id: string
          created_at: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          seen: boolean
        }
        ComputedFields: never
        Insert: {
          clipper_id: string
          created_at?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          seen?: boolean
        }
        Update: {
          clipper_id?: string
          created_at?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          seen?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "clipper_events_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      clipper_stats: {
        Row: {
          approved_clips: number
          campaign_id: string
          clipper_id: string
          display_name: string
          earnings_ron: number
          final_rank: number | null
          level: string
          points: number
          streak_days: number
          superfan_score: number
          updated_at: string | null
          verified_views: number
        }
        ComputedFields: never
        Insert: {
          approved_clips?: number
          campaign_id: string
          clipper_id: string
          display_name: string
          earnings_ron?: number
          final_rank?: number | null
          level?: string
          points?: number
          streak_days?: number
          superfan_score?: number
          updated_at?: string | null
          verified_views?: number
        }
        Update: {
          approved_clips?: number
          campaign_id?: string
          clipper_id?: string
          display_name?: string
          earnings_ron?: number
          final_rank?: number | null
          level?: string
          points?: number
          streak_days?: number
          superfan_score?: number
          updated_at?: string | null
          verified_views?: number
        }
        Relationships: [
          {
            foreignKeyName: "clipper_stats_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clipper_stats_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_samples: {
        Row: {
          author_handle: string | null
          body: string
          comment_likes: number
          created_at: string | null
          id: string
          mentions_artist: boolean | null
          platform: Database["public"]["Enums"]["platform_t"]
          quotes_lyrics: boolean | null
          sentiment: string | null
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          author_handle?: string | null
          body: string
          comment_likes?: number
          created_at?: string | null
          id?: string
          mentions_artist?: boolean | null
          platform: Database["public"]["Enums"]["platform_t"]
          quotes_lyrics?: boolean | null
          sentiment?: string | null
          submission_id: string
        }
        Update: {
          author_handle?: string | null
          body?: string
          comment_likes?: number
          created_at?: string | null
          id?: string
          mentions_artist?: boolean | null
          platform?: Database["public"]["Enums"]["platform_t"]
          quotes_lyrics?: boolean | null
          sentiment?: string | null
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_samples_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          created_at: string | null
          id: string
          logo_url: string | null
          name: string
          slug: string
          type: Database["public"]["Enums"]["company_type_t"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name: string
          slug: string
          type: Database["public"]["Enums"]["company_type_t"]
        }
        Update: {
          created_at?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          slug?: string
          type?: Database["public"]["Enums"]["company_type_t"]
        }
        Relationships: []
      }
      daily_settlements: {
        Row: {
          base_points: number
          bonus_points: number
          clipper_id: string
          created_at: string | null
          day: string
          multiplier: number
          streak_length: number
        }
        ComputedFields: never
        Insert: {
          base_points: number
          bonus_points: number
          clipper_id: string
          created_at?: string | null
          day: string
          multiplier: number
          streak_length: number
        }
        Update: {
          base_points?: number
          bonus_points?: number
          clipper_id?: string
          created_at?: string | null
          day?: string
          multiplier?: number
          streak_length?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_settlements_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_invites: {
        Row: {
          artist_slug: string
          campaign_id: string | null
          created_at: string | null
          handle: string
          id: string
          invited_by: string | null
          platform: Database["public"]["Enums"]["platform_t"]
        }
        ComputedFields: never
        Insert: {
          artist_slug: string
          campaign_id?: string | null
          created_at?: string | null
          handle: string
          id?: string
          invited_by?: string | null
          platform: Database["public"]["Enums"]["platform_t"]
        }
        Update: {
          artist_slug?: string
          campaign_id?: string | null
          created_at?: string | null
          handle?: string
          id?: string
          invited_by?: string | null
          platform?: Database["public"]["Enums"]["platform_t"]
        }
        Relationships: [
          {
            foreignKeyName: "fan_invites_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fan_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          created_at: string | null
          error: string | null
          finished_at: string | null
          id: string
          payload: NonNullable<Json>
          started_at: string | null
          status: Database["public"]["Enums"]["job_status_t"]
          type: Database["public"]["Enums"]["job_type_t"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status_t"]
          type: Database["public"]["Enums"]["job_type_t"]
        }
        Update: {
          created_at?: string | null
          error?: string | null
          finished_at?: string | null
          id?: string
          payload?: NonNullable<Json>
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status_t"]
          type?: Database["public"]["Enums"]["job_type_t"]
        }
        Relationships: []
      }
      library_clips: {
        Row: {
          campaign_id: string
          created_at: string | null
          end_s: number | null
          hook_text: string | null
          hook_type: string | null
          id: string
          moment_type: string | null
          origin: Database["public"]["Enums"]["clip_origin_t"]
          path_captioned: string | null
          path_clean: string | null
          pick_reason: string | null
          prompt: string | null
          requested_by: string | null
          segments: Json | null
          source_video_id: string
          start_s: number | null
          status: Database["public"]["Enums"]["clip_status_t"]
          thumbnail_path: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string | null
          end_s?: number | null
          hook_text?: string | null
          hook_type?: string | null
          id?: string
          moment_type?: string | null
          origin?: Database["public"]["Enums"]["clip_origin_t"]
          path_captioned?: string | null
          path_clean?: string | null
          pick_reason?: string | null
          prompt?: string | null
          requested_by?: string | null
          segments?: Json | null
          source_video_id: string
          start_s?: number | null
          status?: Database["public"]["Enums"]["clip_status_t"]
          thumbnail_path?: string | null
          title?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string | null
          end_s?: number | null
          hook_text?: string | null
          hook_type?: string | null
          id?: string
          moment_type?: string | null
          origin?: Database["public"]["Enums"]["clip_origin_t"]
          path_captioned?: string | null
          path_clean?: string | null
          pick_reason?: string | null
          prompt?: string | null
          requested_by?: string | null
          segments?: Json | null
          source_video_id?: string
          start_s?: number | null
          status?: Database["public"]["Enums"]["clip_status_t"]
          thumbnail_path?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_clips_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_clips_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_clips_source_video_id_fkey"
            columns: ["campaign_id", "source_video_id"]
            isOneToOne: false
            referencedRelation: "source_videos"
            referencedColumns: ["campaign_id", "id"]
          },
        ]
      }
      mission_progress: {
        Row: {
          clipper_id: string
          completed_at: string | null
          mission_id: string
          progress: number
        }
        ComputedFields: never
        Insert: {
          clipper_id: string
          completed_at?: string | null
          mission_id: string
          progress?: number
        }
        Update: {
          clipper_id?: string
          completed_at?: string | null
          mission_id?: string
          progress?: number
        }
        Relationships: [
          {
            foreignKeyName: "mission_progress_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_progress_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      missions: {
        Row: {
          campaign_id: string | null
          code: string
          description: string | null
          id: string
          reward_points: number
          target: number
          title: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          code: string
          description?: string | null
          id?: string
          reward_points?: number
          target?: number
          title: string
        }
        Update: {
          campaign_id?: string | null
          code?: string
          description?: string | null
          id?: string
          reward_points?: number
          target?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "missions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      point_events: {
        Row: {
          campaign_id: string | null
          clipper_id: string
          created_at: string | null
          day: string | null
          id: string
          kind: string
          points: number
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          clipper_id: string
          created_at?: string | null
          day?: string | null
          id?: string
          kind: string
          points: number
          submission_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          clipper_id?: string
          created_at?: string | null
          day?: string | null
          id?: string
          kind?: string
          points?: number
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "point_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_events_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          company_id: string | null
          created_at: string | null
          display_name: string
          featured_achievements: string[]
          id: string
          is_guest: boolean
          og_number: number | null
          role: Database["public"]["Enums"]["role_t"]
          streak_days: number
          streak_last_day: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          company_id?: string | null
          created_at?: string | null
          display_name: string
          featured_achievements?: string[]
          id: string
          is_guest?: boolean
          og_number?: number | null
          role?: Database["public"]["Enums"]["role_t"]
          streak_days?: number
          streak_last_day?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          company_id?: string | null
          created_at?: string | null
          display_name?: string
          featured_achievements?: string[]
          id?: string
          is_guest?: boolean
          og_number?: number | null
          role?: Database["public"]["Enums"]["role_t"]
          streak_days?: number
          streak_last_day?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_claims: {
        Row: {
          clipper_id: string | null
          created_at: string | null
          id: string
          reward_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          clipper_id?: string | null
          created_at?: string | null
          id?: string
          reward_id?: string | null
          status?: string
        }
        Update: {
          clipper_id?: string | null
          created_at?: string | null
          id?: string
          reward_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_claims_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_claims_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          company_id: string | null
          cost_points: number
          description: string | null
          id: string
          image_url: string | null
          min_level: string
          stock: number
          title: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          cost_points?: number
          description?: string | null
          id?: string
          image_url?: string | null
          min_level?: string
          stock?: number
          title: string
        }
        Update: {
          company_id?: string | null
          cost_points?: number
          description?: string | null
          id?: string
          image_url?: string | null
          min_level?: string
          stock?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      scores: {
        Row: {
          computed_at: string | null
          consistency: number | null
          est_result: number | null
          impact: number | null
          reaction: number | null
          submission_id: string
          total: number | null
        }
        ComputedFields: never
        Insert: {
          computed_at?: string | null
          consistency?: number | null
          est_result?: number | null
          impact?: number | null
          reaction?: number | null
          submission_id: string
          total?: number | null
        }
        Update: {
          computed_at?: string | null
          consistency?: number | null
          est_result?: number | null
          impact?: number | null
          reaction?: number | null
          submission_id?: string
          total?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "scores_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      source_videos: {
        Row: {
          campaign_id: string
          created_at: string | null
          duration_s: number | null
          id: string
          status: Database["public"]["Enums"]["source_status_t"]
          storage_path: string
          transcript: Json | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string | null
          duration_s?: number | null
          id?: string
          status?: Database["public"]["Enums"]["source_status_t"]
          storage_path: string
          transcript?: Json | null
        }
        Update: {
          campaign_id?: string
          created_at?: string | null
          duration_s?: number | null
          id?: string
          status?: Database["public"]["Enums"]["source_status_t"]
          storage_path?: string
          transcript?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "source_videos_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_audience: {
        Row: {
          age: Json | null
          cities: Json | null
          created_at: string | null
          gender: Json | null
          retention: Json | null
          submission_id: string
          traffic: Json | null
        }
        ComputedFields: never
        Insert: {
          age?: Json | null
          cities?: Json | null
          created_at?: string | null
          gender?: Json | null
          retention?: Json | null
          submission_id: string
          traffic?: Json | null
        }
        Update: {
          age?: Json | null
          cities?: Json | null
          created_at?: string | null
          gender?: Json | null
          retention?: Json | null
          submission_id?: string
          traffic?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "submission_audience_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: true
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_metrics: {
        Row: {
          avg_watch_s: number | null
          captured_at: string | null
          comments: number
          completion_rate: number | null
          follows: number
          id: string
          is_simulated: boolean
          likes: number
          profile_visits: number
          saves: number
          sends: number
          shares: number
          skip_rate: number | null
          sound_clicks: number
          submission_id: string
          views: number
        }
        ComputedFields: never
        Insert: {
          avg_watch_s?: number | null
          captured_at?: string | null
          comments?: number
          completion_rate?: number | null
          follows?: number
          id?: string
          is_simulated?: boolean
          likes?: number
          profile_visits?: number
          saves?: number
          sends?: number
          shares?: number
          skip_rate?: number | null
          sound_clicks?: number
          submission_id: string
          views?: number
        }
        Update: {
          avg_watch_s?: number | null
          captured_at?: string | null
          comments?: number
          completion_rate?: number | null
          follows?: number
          id?: string
          is_simulated?: boolean
          likes?: number
          profile_visits?: number
          saves?: number
          sends?: number
          shares?: number
          skip_rate?: number | null
          sound_clicks?: number
          submission_id?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "submission_metrics_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          appealed: boolean
          campaign_id: string
          caption: string | null
          clipper_id: string
          created_at: string | null
          first_pass: boolean | null
          guest_post: boolean
          flag_cleared_at: string | null
          hook_type: string | null
          id: string
          is_original: boolean
          is_simulated: boolean
          length_s: number | null
          library_clip_id: string | null
          moment_type: string | null
          platform: Database["public"]["Enums"]["platform_t"]
          post_url: string | null
          posted_at: string | null
          posted_hour: number | null
          status: Database["public"]["Enums"]["submission_status_t"]
          storage_path: string | null
          verdict: Json | null
          verdict_reason: string | null
          view_points_awarded: number
        }
        ComputedFields: never
        Insert: {
          appealed?: boolean
          campaign_id: string
          caption?: string | null
          clipper_id: string
          created_at?: string | null
          first_pass?: boolean | null
          guest_post?: boolean
          flag_cleared_at?: string | null
          hook_type?: string | null
          id?: string
          is_original?: boolean
          is_simulated?: boolean
          length_s?: number | null
          library_clip_id?: string | null
          moment_type?: string | null
          platform?: Database["public"]["Enums"]["platform_t"]
          post_url?: string | null
          posted_at?: string | null
          posted_hour?: number | null
          status?: Database["public"]["Enums"]["submission_status_t"]
          storage_path?: string | null
          verdict?: Json | null
          verdict_reason?: string | null
          view_points_awarded?: number
        }
        Update: {
          appealed?: boolean
          campaign_id?: string
          caption?: string | null
          clipper_id?: string
          created_at?: string | null
          first_pass?: boolean | null
          guest_post?: boolean
          flag_cleared_at?: string | null
          hook_type?: string | null
          id?: string
          is_original?: boolean
          is_simulated?: boolean
          length_s?: number | null
          library_clip_id?: string | null
          moment_type?: string | null
          platform?: Database["public"]["Enums"]["platform_t"]
          post_url?: string | null
          posted_at?: string | null
          posted_hour?: number | null
          status?: Database["public"]["Enums"]["submission_status_t"]
          storage_path?: string | null
          verdict?: Json | null
          verdict_reason?: string | null
          view_points_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "submissions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_clipper_id_fkey"
            columns: ["clipper_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_library_clip_id_fkey"
            columns: ["library_clip_id"]
            isOneToOne: false
            referencedRelation: "library_clips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      achievement_rarity: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          share: number
          tier: number
        }[]
      }
      apply_settlements: {
        Args: { p_rows: Json; p_seen?: boolean }
        Returns: number
      }
      auth_company_id: { Args: Record<PropertyKey, never>; Returns: string }
      auth_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["role_t"]
      }
      award_view_points: {
        Args: { p_due: number[]; p_submissions: string[] }
        Returns: undefined
      }
      day_points: {
        Args: { p_clippers?: string[]; p_days?: string[] }
        Returns: {
          campaign_id: string
          clipper_id: string
          day: string
          kind: string
          last_at: string
          points: number
        }[]
      }
      save_achievements: {
        Args: { p_rows: Json; p_seen?: boolean }
        Returns: {
          clipper_id: string
          code: string
          previous_tier: number
          tier: number
        }[]
      }
      save_clipper_stats: {
        Args: { p_levels: Json; p_rows: Json; p_seen?: boolean }
        Returns: undefined
      }
    }
    Enums: {
      campaign_status_t: "draft" | "library_review" | "live" | "ended"
      clip_origin_t: "auto" | "prompt"
      clip_status_t:
        | "pending"
        | "processing"
        | "ready"
        | "approved"
        | "hidden"
        | "failed"
      company_type_t: "label" | "festival" | "creator_network" | "film"
      job_status_t: "queued" | "running" | "done" | "failed"
      job_type_t:
        | "transcribe"
        | "auto_clip"
        | "prompt_clip"
        | "review_submission"
        | "analyze_comments"
      platform_t: "tiktok" | "instagram" | "youtube"
      role_t: "clipper" | "company" | "group_admin"
      source_status_t:
        | "uploaded"
        | "transcribing"
        | "transcribed"
        | "clipping"
        | "ready"
        | "failed"
      submission_status_t:
        | "uploaded"
        | "reviewing"
        | "approved"
        | "rejected"
        | "human_review"
        | "posted"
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
      campaign_status_t: ["draft", "library_review", "live", "ended"],
      clip_origin_t: ["auto", "prompt"],
      clip_status_t: [
        "pending",
        "processing",
        "ready",
        "approved",
        "hidden",
        "failed",
      ],
      company_type_t: ["label", "festival", "creator_network", "film"],
      job_status_t: ["queued", "running", "done", "failed"],
      job_type_t: [
        "transcribe",
        "auto_clip",
        "prompt_clip",
        "review_submission",
        "analyze_comments",
      ],
      platform_t: ["tiktok", "instagram", "youtube"],
      role_t: ["clipper", "company", "group_admin"],
      source_status_t: [
        "uploaded",
        "transcribing",
        "transcribed",
        "clipping",
        "ready",
        "failed",
      ],
      submission_status_t: [
        "uploaded",
        "reviewing",
        "approved",
        "rejected",
        "human_review",
        "posted",
      ],
    },
  },
} as const
