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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      academic_offerings: {
        Row: {
          age_range: string | null
          created_at: string
          description: string | null
          display_order: number
          id: string
          level: Database["public"]["Enums"]["school_level"]
          name: string
          tenant_id: string
        }
        Insert: {
          age_range?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          level: Database["public"]["Enums"]["school_level"]
          name: string
          tenant_id: string
        }
        Update: {
          age_range?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          level?: Database["public"]["Enums"]["school_level"]
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_offerings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      admissions_info: {
        Row: {
          contact_email: string | null
          costs: Json | null
          intro: string | null
          process_steps: Json | null
          requirements: Json | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          costs?: Json | null
          intro?: string | null
          process_steps?: Json | null
          requirements?: Json | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          costs?: Json | null
          intro?: string | null
          process_steps?: Json | null
          requirements?: Json | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admissions_info_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          body: string | null
          created_at: string
          expires_at: string | null
          id: string
          tenant_id: string
          title: string
          urgency: Database["public"]["Enums"]["urgency_level"]
        }
        Insert: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          tenant_id: string
          title: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Update: {
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          tenant_id?: string
          title?: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Relationships: [
          {
            foreignKeyName: "announcements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          subject: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          subject?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          subject?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      institutional: {
        Row: {
          founded_year: number | null
          history: string | null
          mission: string | null
          org_chart_url: string | null
          tenant_id: string
          updated_at: string
          values_text: string | null
          vision: string | null
        }
        Insert: {
          founded_year?: number | null
          history?: string | null
          mission?: string | null
          org_chart_url?: string | null
          tenant_id: string
          updated_at?: string
          values_text?: string | null
          vision?: string | null
        }
        Update: {
          founded_year?: number | null
          history?: string | null
          mission?: string | null
          org_chart_url?: string | null
          tenant_id?: string
          updated_at?: string
          values_text?: string | null
          vision?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "institutional_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      news: {
        Row: {
          body: string | null
          created_at: string
          excerpt: string | null
          id: string
          image_url: string | null
          is_published: boolean
          published_at: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          published_at?: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_published?: boolean
          published_at?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          accent_color: string | null
          address: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          hero_image_url: string | null
          id: string
          logo_url: string | null
          name: string
          primary_color: string | null
          slug: string
          tagline: string | null
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          hero_image_url?: string | null
          id?: string
          logo_url?: string | null
          name: string
          primary_color?: string | null
          slug: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          hero_image_url?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          primary_color?: string | null
          slug?: string
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_logs: {
        Row: {
          auth_tag: string
          author_id: string
          ciphertext: string
          created_at: string
          id: string
          iv: string
          key_version: number
          risk_at_session: Database["public"]["Enums"]["risk_level"] | null
          session_date: string
          student_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          auth_tag: string
          author_id: string
          ciphertext: string
          created_at?: string
          id?: string
          iv: string
          key_version?: number
          risk_at_session?: Database["public"]["Enums"]["risk_level"] | null
          session_date?: string
          student_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          auth_tag?: string
          author_id?: string
          ciphertext?: string
          created_at?: string
          id?: string
          iv?: string
          key_version?: number
          risk_at_session?: Database["public"]["Enums"]["risk_level"] | null
          session_date?: string
          student_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellbeing_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_referrals: {
        Row: {
          created_at: string
          created_by: string
          id: string
          notes: string | null
          reason: string
          referral_type: Database["public"]["Enums"]["referral_type"]
          specialist_contact: string | null
          specialist_name: string
          status: Database["public"]["Enums"]["referral_status"]
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          notes?: string | null
          reason: string
          referral_type?: Database["public"]["Enums"]["referral_type"]
          specialist_contact?: string | null
          specialist_name: string
          status?: Database["public"]["Enums"]["referral_status"]
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          notes?: string | null
          reason?: string
          referral_type?: Database["public"]["Enums"]["referral_type"]
          specialist_contact?: string | null
          specialist_name?: string
          status?: Database["public"]["Enums"]["referral_status"]
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_referrals_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellbeing_referrals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_signatures: {
        Row: {
          content_hash: string
          id: string
          signature_image: string | null
          signed_at: string
          signer_id: string
          signer_name: string
          signer_role: string
          subject_id: string
          subject_type: string
          tenant_id: string
        }
        Insert: {
          content_hash: string
          id?: string
          signature_image?: string | null
          signed_at?: string
          signer_id: string
          signer_name: string
          signer_role: string
          subject_id: string
          subject_type: string
          tenant_id: string
        }
        Update: {
          content_hash?: string
          id?: string
          signature_image?: string | null
          signed_at?: string
          signer_id?: string
          signer_name?: string
          signer_role?: string
          subject_id?: string
          subject_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_signatures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_students: {
        Row: {
          background: string | null
          birthdate: string | null
          created_at: string
          created_by: string | null
          current_risk: Database["public"]["Enums"]["risk_level"]
          full_name: string
          grade: string | null
          guardian_email: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          risk_updated_at: string
          risk_updated_by: string | null
          section: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          background?: string | null
          birthdate?: string | null
          created_at?: string
          created_by?: string | null
          current_risk?: Database["public"]["Enums"]["risk_level"]
          full_name: string
          grade?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          risk_updated_at?: string
          risk_updated_by?: string | null
          section?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          background?: string | null
          birthdate?: string | null
          created_at?: string
          created_by?: string | null
          current_risk?: Database["public"]["Enums"]["risk_level"]
          full_name?: string
          grade?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          risk_updated_at?: string
          risk_updated_by?: string | null
          section?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_user_tenant: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _tenant_id: string
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "admin"
        | "psychologist"
        | "teacher"
        | "parent"
        | "student"
      referral_status: "pending" | "in_progress" | "completed" | "cancelled"
      referral_type: "internal" | "external"
      risk_level: "green" | "yellow" | "red"
      school_level: "preescolar" | "primaria" | "secundaria" | "extracurricular"
      urgency_level: "info" | "importante" | "urgente"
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
      app_role: [
        "super_admin",
        "admin",
        "psychologist",
        "teacher",
        "parent",
        "student",
      ],
      referral_status: ["pending", "in_progress", "completed", "cancelled"],
      referral_type: ["internal", "external"],
      risk_level: ["green", "yellow", "red"],
      school_level: ["preescolar", "primaria", "secundaria", "extracurricular"],
      urgency_level: ["info", "importante", "urgente"],
    },
  },
} as const
