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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      assignment_metrics: {
        Row: {
          accuracy_percentage: number | null
          assignment_id: string
          calculated_at: string
          created_at: string
          finalized_at: string | null
          goal_tags: string[] | null
          id: string
          is_finalized: boolean
          pillar_tags: string[] | null
          raw_metrics: Json | null
          rubric_scores: Json | null
          updated_at: string
          words_per_minute: number | null
        }
        Insert: {
          accuracy_percentage?: number | null
          assignment_id: string
          calculated_at?: string
          created_at?: string
          finalized_at?: string | null
          goal_tags?: string[] | null
          id?: string
          is_finalized?: boolean
          pillar_tags?: string[] | null
          raw_metrics?: Json | null
          rubric_scores?: Json | null
          updated_at?: string
          words_per_minute?: number | null
        }
        Update: {
          accuracy_percentage?: number | null
          assignment_id?: string
          calculated_at?: string
          created_at?: string
          finalized_at?: string | null
          goal_tags?: string[] | null
          id?: string
          is_finalized?: boolean
          pillar_tags?: string[] | null
          raw_metrics?: Json | null
          rubric_scores?: Json | null
          updated_at?: string
          words_per_minute?: number | null
        }
        Relationships: []
      }
      assignments: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          id: string
          is_finalized: boolean
          notes: string | null
          notes_last_saved: string | null
          opened_at: string | null
          question_set_id: string
          status: string
          student_id: string
          title: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          is_finalized?: boolean
          notes?: string | null
          notes_last_saved?: string | null
          opened_at?: string | null
          question_set_id: string
          status?: string
          student_id: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          is_finalized?: boolean
          notes?: string | null
          notes_last_saved?: string | null
          opened_at?: string | null
          question_set_id?: string
          status?: string
          student_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_question_set_id_fkey"
            columns: ["question_set_id"]
            isOneToOne: false
            referencedRelation: "question_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          actor_user_id: string
          created_at: string
          duration_ms: number | null
          error_message: string | null
          id: string
          num_questions: number | null
          outcome: string
          source_file_id: string | null
          student_id: string | null
        }
        Insert: {
          actor_user_id: string
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          num_questions?: number | null
          outcome: string
          source_file_id?: string | null
          student_id?: string | null
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          num_questions?: number | null
          outcome?: string
          source_file_id?: string | null
          student_id?: string | null
        }
        Relationships: []
      }
      insights: {
        Row: {
          created_at: string
          date_range_end: string | null
          date_range_start: string | null
          generated_by: string
          generation_mode: string
          goal_pillar_filter: string | null
          id: string
          improvement_areas: Json
          progress_notes: string
          source_assignment_ids: string[]
          strengths: Json
          student_id: string
          summary_text: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_range_end?: string | null
          date_range_start?: string | null
          generated_by: string
          generation_mode: string
          goal_pillar_filter?: string | null
          id?: string
          improvement_areas: Json
          progress_notes: string
          source_assignment_ids: string[]
          strengths: Json
          student_id: string
          summary_text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_range_end?: string | null
          date_range_start?: string | null
          generated_by?: string
          generation_mode?: string
          goal_pillar_filter?: string | null
          id?: string
          improvement_areas?: Json
          progress_notes?: string
          source_assignment_ids?: string[]
          strengths?: Json
          student_id?: string
          summary_text?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      question_answers: {
        Row: {
          answer: string
          created_at: string
          id: string
          order_index: number
          question: string
          question_set_id: string
        }
        Insert: {
          answer: string
          created_at?: string
          id?: string
          order_index: number
          question: string
          question_set_id: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          order_index?: number
          question?: string
          question_set_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_answers_question_set_id_fkey"
            columns: ["question_set_id"]
            isOneToOne: false
            referencedRelation: "question_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      question_sets: {
        Row: {
          background_summary: string | null
          created_at: string
          created_by: string
          difficulty: string
          goal_emphasis: string | null
          id: string
          pillar_emphasis: string | null
          source_file_id: string | null
          student_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          background_summary?: string | null
          created_at?: string
          created_by: string
          difficulty: string
          goal_emphasis?: string | null
          id?: string
          pillar_emphasis?: string | null
          source_file_id?: string | null
          student_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          background_summary?: string | null
          created_at?: string
          created_by?: string
          difficulty?: string
          goal_emphasis?: string | null
          id?: string
          pillar_emphasis?: string | null
          source_file_id?: string | null
          student_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_sets_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "source_files"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          endpoint: string
          request_count: number
          user_id: string
          window_start: string
        }
        Insert: {
          endpoint: string
          request_count?: number
          user_id: string
          window_start?: string
        }
        Update: {
          endpoint?: string
          request_count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      source_files: {
        Row: {
          content: string
          created_at: string
          created_by: string
          id: string
          source_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by: string
          id?: string
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_responses: {
        Row: {
          assignment_id: string
          audio_url: string | null
          created_at: string
          id: string
          question_id: string
          transcript: string | null
          updated_at: string
        }
        Insert: {
          assignment_id: string
          audio_url?: string | null
          created_at?: string
          id?: string
          question_id: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          audio_url?: string | null
          created_at?: string
          id?: string
          question_id?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          assigned_slp_id: string
          created_at: string
          created_by: string
          date_of_birth: string
          first_name: string
          grade: string
          id: string
          last_name: string
          updated_at: string
        }
        Insert: {
          assigned_slp_id: string
          created_at?: string
          created_by: string
          date_of_birth: string
          first_name: string
          grade: string
          id?: string
          last_name: string
          updated_at?: string
        }
        Update: {
          assigned_slp_id?: string
          created_at?: string
          created_by?: string
          date_of_birth?: string
          first_name?: string
          grade?: string
          id?: string
          last_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_assigned_slp_id_fkey"
            columns: ["assigned_slp_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      user_role: "ADMIN" | "SLP" | "STUDENT"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      user_role: ["ADMIN", "SLP", "STUDENT"],
    },
  },
} as const
