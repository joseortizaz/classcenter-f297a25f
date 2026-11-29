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
      absence_justifications: {
        Row: {
          absence_date: string
          attachment_url: string | null
          created_at: string
          id: string
          parent_id: string
          reason: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          absence_date: string
          attachment_url?: string | null
          created_at?: string
          id?: string
          parent_id: string
          reason: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          absence_date?: string
          attachment_url?: string | null
          created_at?: string
          id?: string
          parent_id?: string
          reason?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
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
      academic_periods: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_active: boolean
          name: string
          start_date: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_active?: boolean
          name: string
          start_date: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_periods_tenant_id_fkey"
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
          audience_roles: Database["public"]["Enums"]["app_role"][] | null
          body: string | null
          created_at: string
          expires_at: string | null
          id: string
          tenant_id: string
          title: string
          urgency: Database["public"]["Enums"]["urgency_level"]
        }
        Insert: {
          audience_roles?: Database["public"]["Enums"]["app_role"][] | null
          body?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          tenant_id: string
          title: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
        }
        Update: {
          audience_roles?: Database["public"]["Enums"]["app_role"][] | null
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
      appointment_requests: {
        Row: {
          alternative_at: string | null
          confirmed_at: string | null
          created_at: string
          id: string
          modality: string
          parent_id: string
          preferred_at: string
          reason: string | null
          staff_notes: string | null
          status: string
          student_id: string
          subject: string
          target_role: string
          target_user_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          alternative_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          modality?: string
          parent_id: string
          preferred_at: string
          reason?: string | null
          staff_notes?: string | null
          status?: string
          student_id: string
          subject: string
          target_role: string
          target_user_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          alternative_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          modality?: string
          parent_id?: string
          preferred_at?: string
          reason?: string | null
          staff_notes?: string | null
          status?: string
          student_id?: string
          subject?: string
          target_role?: string
          target_user_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      assignment_submissions: {
        Row: {
          assignment_id: string
          attachment_mime: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          content: string | null
          external_url: string | null
          id: string
          is_late: boolean
          status: string
          student_id: string
          submitted_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          content?: string | null
          external_url?: string | null
          id?: string
          is_late?: boolean
          status?: string
          student_id: string
          submitted_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          content?: string | null
          external_url?: string | null
          id?: string
          is_late?: boolean
          status?: string
          student_id?: string
          submitted_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          class_id: string
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          max_score: number
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          max_score?: number
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          max_score?: number
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          class_id: string
          created_at: string
          date: string
          id: string
          notes: string | null
          recorded_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          date: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          date?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          metadata: Json
          tenant_id: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json
          tenant_id?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          metadata?: Json
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_subscription_tokens: {
        Row: {
          created_at: string
          id: string
          revoked_at: string | null
          tenant_id: string
          token_hash: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          revoked_at?: string | null
          tenant_id: string
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          revoked_at?: string | null
          tenant_id?: string
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      class_materials: {
        Row: {
          attachment_mime: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          class_id: string
          content: string | null
          created_at: string
          created_by: string
          description: string | null
          external_url: string | null
          id: string
          published: boolean
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          class_id: string
          content?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          external_url?: string | null
          id?: string
          published?: boolean
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          class_id?: string
          content?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          external_url?: string | null
          id?: string
          published?: boolean
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_materials_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_materials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_schedule: {
        Row: {
          class_id: string
          created_at: string
          created_by: string | null
          end_time: string
          id: string
          room: string | null
          start_time: string
          tenant_id: string
          topic: string | null
          updated_at: string
          weekday: number
        }
        Insert: {
          class_id: string
          created_at?: string
          created_by?: string | null
          end_time: string
          id?: string
          room?: string | null
          start_time: string
          tenant_id: string
          topic?: string | null
          updated_at?: string
          weekday: number
        }
        Update: {
          class_id?: string
          created_at?: string
          created_by?: string | null
          end_time?: string
          id?: string
          room?: string | null
          start_time?: string
          tenant_id?: string
          topic?: string | null
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "class_schedule_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedule_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          grade_level: string
          id: string
          name: string
          period_id: string
          section: string | null
          subject_id: string
          teacher_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          grade_level: string
          id?: string
          name: string
          period_id: string
          section?: string | null
          subject_id: string
          teacher_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          grade_level?: string
          id?: string
          name?: string
          period_id?: string
          section?: string | null
          subject_id?: string
          teacher_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "academic_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_requests: {
        Row: {
          category: string | null
          class_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          is_active: boolean
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          class_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_active?: boolean
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          class_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_active?: boolean
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_requests_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_responses: {
        Row: {
          created_at: string
          decision: string
          id: string
          notes: string | null
          parent_id: string
          request_id: string
          signature_name: string
          signed_at: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          decision: string
          id?: string
          notes?: string | null
          parent_id: string
          request_id: string
          signature_name: string
          signed_at?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          notes?: string | null
          parent_id?: string
          request_id?: string
          signature_name?: string
          signed_at?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_responses_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "consent_requests"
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
      email_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          provider_id: string | null
          status: string
          subject: string
          tenant_id: string | null
          to_email: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          provider_id?: string | null
          status: string
          subject: string
          tenant_id?: string | null
          to_email: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          provider_id?: string | null
          status?: string
          subject?: string
          tenant_id?: string | null
          to_email?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_queue: {
        Row: {
          attempts: number
          created_at: string
          error: string | null
          html: string
          id: string
          idempotency_key: string | null
          kind: string
          scheduled_for: string
          sent_at: string | null
          subject: string
          tenant_id: string | null
          to_email: string
          user_id: string | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          error?: string | null
          html: string
          id?: string
          idempotency_key?: string | null
          kind: string
          scheduled_for?: string
          sent_at?: string | null
          subject: string
          tenant_id?: string | null
          to_email: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          error?: string | null
          html?: string
          id?: string
          idempotency_key?: string | null
          kind?: string
          scheduled_for?: string
          sent_at?: string | null
          subject?: string
          tenant_id?: string | null
          to_email?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_queue_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          class_id: string
          created_at: string
          id: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          student_id: string
          tenant_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_concepts: {
        Row: {
          amount: number
          code: string
          created_at: string
          currency: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          periodicity: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          code: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          periodicity?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          periodicity?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_concepts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grades: {
        Row: {
          assignment_id: string
          comment: string | null
          created_at: string
          graded_by: string | null
          id: string
          score: number
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          comment?: string | null
          created_at?: string
          graded_by?: string | null
          id?: string
          score: number
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          comment?: string | null
          created_at?: string
          graded_by?: string | null
          id?: string
          score?: number
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grades_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_tenant_id_fkey"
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
      institutional_calendar: {
        Row: {
          all_day: boolean
          audience_roles: Database["public"]["Enums"]["app_role"][]
          category: string
          color: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          grade_levels: string[]
          id: string
          is_recurring: boolean
          location: string | null
          recurrence_rule: string | null
          source: string
          starts_at: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean
          audience_roles?: Database["public"]["Enums"]["app_role"][]
          category?: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          grade_levels?: string[]
          id?: string
          is_recurring?: boolean
          location?: string | null
          recurrence_rule?: string | null
          source?: string
          starts_at: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          audience_roles?: Database["public"]["Enums"]["app_role"][]
          category?: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          grade_levels?: string[]
          id?: string
          is_recurring?: boolean
          location?: string | null
          recurrence_rule?: string | null
          source?: string
          starts_at?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "institutional_calendar_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string
          description: string
          fee_concept_id: string | null
          id: string
          invoice_id: string
          line_total: number
          quantity: number
          tenant_id: string
          unit_amount: number
        }
        Insert: {
          created_at?: string
          description: string
          fee_concept_id?: string | null
          id?: string
          invoice_id: string
          line_total: number
          quantity?: number
          tenant_id: string
          unit_amount: number
        }
        Update: {
          created_at?: string
          description?: string
          fee_concept_id?: string | null
          id?: string
          invoice_id?: string
          line_total?: number
          quantity?: number
          tenant_id?: string
          unit_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_fee_concept_id_fkey"
            columns: ["fee_concept_id"]
            isOneToOne: false
            referencedRelation: "fee_concepts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          currency: string
          due_date: string
          id: string
          issue_date: string
          ncf: string | null
          ncf_sequence_id: string | null
          ncf_type: string | null
          notes: string | null
          number: string
          paid_amount: number
          period_id: string | null
          status: string
          student_id: string
          subtotal: number
          tenant_id: string
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          due_date: string
          id?: string
          issue_date?: string
          ncf?: string | null
          ncf_sequence_id?: string | null
          ncf_type?: string | null
          notes?: string | null
          number: string
          paid_amount?: number
          period_id?: string | null
          status?: string
          student_id: string
          subtotal?: number
          tenant_id: string
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          due_date?: string
          id?: string
          issue_date?: string
          ncf?: string | null
          ncf_sequence_id?: string | null
          ncf_type?: string | null
          notes?: string | null
          number?: string
          paid_amount?: number
          period_id?: string | null
          status?: string
          student_id?: string
          subtotal?: number
          tenant_id?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_ncf_sequence_id_fkey"
            columns: ["ncf_sequence_id"]
            isOneToOne: false
            referencedRelation: "ncf_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "academic_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      landing_templates: {
        Row: {
          accent_color: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          layout: Json
          name: string
          preview_image_url: string | null
          primary_color: string | null
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          layout?: Json
          name: string
          preview_image_url?: string | null
          primary_color?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          layout?: Json
          name?: string
          preview_image_url?: string | null
          primary_color?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
          subject: string | null
          tenant_id: string
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
          subject?: string | null
          tenant_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
          subject?: string | null
          tenant_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ncf_sequences: {
        Row: {
          alert_threshold: number
          created_at: string
          expires_on: string | null
          id: string
          is_active: boolean
          ncf_type: string
          next_sequence: number
          prefix: string
          range_from: number
          range_to: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          alert_threshold?: number
          created_at?: string
          expires_on?: string | null
          id?: string
          is_active?: boolean
          ncf_type: string
          next_sequence: number
          prefix: string
          range_from: number
          range_to: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          alert_threshold?: number
          created_at?: string
          expires_on?: string | null
          id?: string
          is_active?: boolean
          ncf_type?: string
          next_sequence?: number
          prefix?: string
          range_from?: number
          range_to?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ncf_sequences_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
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
      notification_preferences: {
        Row: {
          email_enabled: boolean
          email_kinds: string[]
          push_enabled: boolean
          quiet_hours_end: number | null
          quiet_hours_start: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          email_enabled?: boolean
          email_kinds?: string[]
          push_enabled?: boolean
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          email_enabled?: boolean
          email_kinds?: string[]
          push_enabled?: boolean
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read_at: string | null
          tenant_id: string
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          read_at?: string | null
          tenant_id: string
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          tenant_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_links: {
        Row: {
          created_at: string
          id: string
          parent_id: string
          relationship: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          parent_id: string
          relationship?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string
          relationship?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          invoice_id: string
          method: string
          notes: string | null
          paid_at: string
          receipt_path: string | null
          recorded_by: string | null
          reference: string | null
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          invoice_id: string
          method: string
          notes?: string | null
          paid_at?: string
          receipt_path?: string | null
          recorded_by?: string | null
          reference?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          invoice_id?: string
          method?: string
          notes?: string | null
          paid_at?: string
          receipt_path?: string | null
          recorded_by?: string | null
          reference?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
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
      qualitative_comments: {
        Row: {
          areas_to_improve: string | null
          class_id: string
          comment: string
          conduct_rating: string | null
          created_at: string
          created_by: string | null
          id: string
          period_id: string
          strengths: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          areas_to_improve?: string | null
          class_id: string
          comment?: string
          conduct_rating?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          period_id: string
          strengths?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          areas_to_improve?: string | null
          class_id?: string
          comment?: string
          conduct_rating?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          period_id?: string
          strengths?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qualitative_comments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualitative_comments_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "academic_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualitative_comments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualitative_comments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_hits: {
        Row: {
          bucket_start: string
          hits: number
          key: string
        }
        Insert: {
          bucket_start: string
          hits?: number
          key: string
        }
        Update: {
          bucket_start?: string
          hits?: number
          key?: string
        }
        Relationships: []
      }
      report_card_templates: {
        Row: {
          created_at: string
          footer_text: string | null
          grade_bands: Json
          header_subtitle: string | null
          header_title: string | null
          logo_url: string | null
          passing_score: number | null
          scale_max: number | null
          scale_min: number | null
          show_attendance: boolean
          show_conduct: boolean
          show_observations: boolean
          signatures: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          footer_text?: string | null
          grade_bands?: Json
          header_subtitle?: string | null
          header_title?: string | null
          logo_url?: string | null
          passing_score?: number | null
          scale_max?: number | null
          scale_min?: number | null
          show_attendance?: boolean
          show_conduct?: boolean
          show_observations?: boolean
          signatures?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          footer_text?: string | null
          grade_bands?: Json
          header_subtitle?: string | null
          header_title?: string | null
          logo_url?: string | null
          passing_score?: number | null
          scale_max?: number | null
          scale_min?: number | null
          show_attendance?: boolean
          show_conduct?: boolean
          show_observations?: boolean
          signatures?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_card_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_criteria: {
        Row: {
          created_at: string
          description: string | null
          id: string
          label: string
          max_points: number
          position: number
          rubric_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          label: string
          max_points?: number
          position?: number
          rubric_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          max_points?: number
          position?: number
          rubric_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_criteria_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "rubrics"
            referencedColumns: ["id"]
          },
        ]
      }
      rubrics: {
        Row: {
          assignment_id: string | null
          class_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assignment_id?: string | null
          class_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string | null
          class_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubrics_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubrics_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      secretary_requests: {
        Row: {
          created_at: string
          details: string | null
          document_url: string | null
          id: string
          processed_at: string | null
          processed_by: string | null
          request_type: string
          requested_by: string
          resolution_notes: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          document_url?: string | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          request_type: string
          requested_by: string
          resolution_notes?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          document_url?: string | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          request_type?: string
          requested_by?: string
          resolution_notes?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      subjects: {
        Row: {
          code: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      teacher_referrals: {
        Row: {
          actions_taken: string | null
          class_id: string | null
          created_at: string
          created_by: string
          grade_level: string | null
          id: string
          psychologist_notes: string | null
          reason: Database["public"]["Enums"]["teacher_referral_reason"]
          reason_description: string
          results_obtained: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          section: string | null
          status: Database["public"]["Enums"]["teacher_referral_status"]
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          actions_taken?: string | null
          class_id?: string | null
          created_at?: string
          created_by: string
          grade_level?: string | null
          id?: string
          psychologist_notes?: string | null
          reason: Database["public"]["Enums"]["teacher_referral_reason"]
          reason_description: string
          results_obtained?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          section?: string | null
          status?: Database["public"]["Enums"]["teacher_referral_status"]
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          actions_taken?: string | null
          class_id?: string | null
          created_at?: string
          created_by?: string
          grade_level?: string | null
          id?: string
          psychologist_notes?: string | null
          reason?: Database["public"]["Enums"]["teacher_referral_reason"]
          reason_description?: string
          results_obtained?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          section?: string | null
          status?: Database["public"]["Enums"]["teacher_referral_status"]
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_referrals_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_referrals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_events: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          is_published: boolean
          location: string | null
          starts_at: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_published?: boolean
          location?: string | null
          starts_at: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          is_published?: boolean
          location?: string | null
          starts_at?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_gallery: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          image_url: string
          is_published: boolean
          sort_order: number
          tenant_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url: string
          is_published?: boolean
          sort_order?: number
          tenant_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string
          is_published?: boolean
          sort_order?: number
          tenant_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_gallery_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_landing_layout: {
        Row: {
          created_at: string
          cta_body: string | null
          cta_button_label: string | null
          cta_button_url: string | null
          cta_title: string | null
          hero_variant: string
          sections_order: Json
          sections_visible: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          cta_body?: string | null
          cta_button_label?: string | null
          cta_button_url?: string | null
          cta_title?: string | null
          hero_variant?: string
          sections_order?: Json
          sections_visible?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cta_body?: string | null
          cta_button_label?: string | null
          cta_button_url?: string | null
          cta_title?: string | null
          hero_variant?: string
          sections_order?: Json
          sections_visible?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_landing_layout_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_testimonials: {
        Row: {
          author_name: string
          author_role: string | null
          avatar_url: string | null
          created_at: string
          id: string
          is_published: boolean
          quote: string
          sort_order: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          author_name: string
          author_role?: string | null
          avatar_url?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          quote: string
          sort_order?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          author_name?: string
          author_role?: string | null
          avatar_url?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          quote?: string
          sort_order?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_testimonials_tenant_id_fkey"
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
          archived_at: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          fiscal_name: string | null
          hero_image_url: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          ncf_enabled: boolean
          primary_color: string | null
          rnc: string | null
          slug: string
          tagline: string | null
          updated_at: string
        }
        Insert: {
          accent_color?: string | null
          address?: string | null
          archived_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          fiscal_name?: string | null
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          ncf_enabled?: boolean
          primary_color?: string | null
          rnc?: string | null
          slug: string
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          address?: string | null
          archived_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          fiscal_name?: string | null
          hero_image_url?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          ncf_enabled?: boolean
          primary_color?: string | null
          rnc?: string | null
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
      wellbeing_appointments: {
        Row: {
          created_at: string
          created_by: string | null
          duration_minutes: number
          id: string
          location: string | null
          modality: string | null
          notes: string | null
          scheduled_at: string
          status: string
          student_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          id?: string
          location?: string | null
          modality?: string | null
          notes?: string | null
          scheduled_at: string
          status?: string
          student_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          id?: string
          location?: string | null
          modality?: string | null
          notes?: string | null
          scheduled_at?: string
          status?: string
          student_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_appointments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_students"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_assessment_templates: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          interpretation: Json | null
          is_active: boolean
          items: Json
          name: string
          scoring_method: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interpretation?: Json | null
          is_active?: boolean
          items?: Json
          name: string
          scoring_method?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          interpretation?: Json | null
          is_active?: boolean
          items?: Json
          name?: string
          scoring_method?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      wellbeing_assessments: {
        Row: {
          applied_by: string | null
          applied_on: string
          created_at: string
          id: string
          interpretation: string | null
          notes: string | null
          responses: Json
          score: number | null
          student_id: string
          template_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          applied_by?: string | null
          applied_on?: string
          created_at?: string
          id?: string
          interpretation?: string | null
          notes?: string | null
          responses?: Json
          score?: number | null
          student_id: string
          template_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          applied_by?: string | null
          applied_on?: string
          created_at?: string
          id?: string
          interpretation?: string | null
          notes?: string | null
          responses?: Json
          score?: number | null
          student_id?: string
          template_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellbeing_assessments_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_assessment_templates"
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
      wellbeing_report_audit: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string | null
          created_at: string
          id: string
          metadata: Json
          report_id: string
          tenant_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          report_id: string
          tenant_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          report_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_report_audit_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_report_messages: {
        Row: {
          auth_tag: string
          ciphertext: string
          created_at: string
          direction: string
          id: string
          iv: string
          key_version: number
          report_id: string
          sender_user_id: string | null
          tenant_id: string
        }
        Insert: {
          auth_tag: string
          ciphertext: string
          created_at?: string
          direction: string
          id?: string
          iv: string
          key_version?: number
          report_id: string
          sender_user_id?: string | null
          tenant_id: string
        }
        Update: {
          auth_tag?: string
          ciphertext?: string
          created_at?: string
          direction?: string
          id?: string
          iv?: string
          key_version?: number
          report_id?: string
          sender_user_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_report_messages_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "wellbeing_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wellbeing_report_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wellbeing_reports: {
        Row: {
          assigned_to: string | null
          auth_tag: string
          case_code_hash: string
          category: string
          ciphertext: string
          closed_at: string | null
          closure_reason: string | null
          created_at: string
          id: string
          is_anonymous: boolean
          iv: string
          key_version: number
          reporter_role: string | null
          reporter_user_id: string | null
          severity: string
          status: string
          subject_student_id: string | null
          subject_type: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          auth_tag: string
          case_code_hash: string
          category: string
          ciphertext: string
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean
          iv: string
          key_version?: number
          reporter_role?: string | null
          reporter_user_id?: string | null
          severity?: string
          status?: string
          subject_student_id?: string | null
          subject_type?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          auth_tag?: string
          case_code_hash?: string
          category?: string
          ciphertext?: string
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          id?: string
          is_anonymous?: boolean
          iv?: string
          key_version?: number
          reporter_role?: string | null
          reporter_user_id?: string | null
          severity?: string
          status?: string
          subject_student_id?: string | null
          subject_type?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_reports_tenant_id_fkey"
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
      _notify: {
        Args: {
          _body: string
          _kind: string
          _link: string
          _tenant: string
          _title: string
          _user: string
        }
        Returns: undefined
      }
      class_of_assignment: { Args: { _assignment: string }; Returns: string }
      current_user_tenant: { Args: never; Returns: string }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      flush_email_queue: { Args: never; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _tenant_id: string
          _user_id: string
        }
        Returns: boolean
      }
      is_enrolled_in_class: {
        Args: { _class: string; _user: string }
        Returns: boolean
      }
      is_parent_of: {
        Args: { _parent: string; _student: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_teacher_of_class: {
        Args: { _class: string; _user: string }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      next_ncf: {
        Args: { _tenant: string; _type: string }
        Returns: {
          ncf: string
          ncf_type: string
          sequence_id: string
        }[]
      }
      parent_has_student_in_class: {
        Args: { _class: string; _parent: string }
        Returns: boolean
      }
      rate_limit_check: {
        Args: { _key: string; _max_hits: number; _window_seconds: number }
        Returns: boolean
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      seed_official_holidays_do: {
        Args: { _tenant: string; _year: number }
        Returns: number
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
        | "secretary"
      attendance_status: "present" | "absent" | "late" | "excused"
      referral_status: "pending" | "in_progress" | "completed" | "cancelled"
      referral_type: "internal" | "external"
      risk_level: "green" | "yellow" | "red"
      school_level: "preescolar" | "primaria" | "secundaria" | "extracurricular"
      teacher_referral_reason:
        | "comportamiento_agresivo"
        | "desatencion"
        | "dificultades_aprendizaje"
        | "otro"
      teacher_referral_status: "pending" | "in_review" | "closed"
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
      app_role: [
        "super_admin",
        "admin",
        "psychologist",
        "teacher",
        "parent",
        "student",
        "secretary",
      ],
      attendance_status: ["present", "absent", "late", "excused"],
      referral_status: ["pending", "in_progress", "completed", "cancelled"],
      referral_type: ["internal", "external"],
      risk_level: ["green", "yellow", "red"],
      school_level: ["preescolar", "primaria", "secundaria", "extracurricular"],
      teacher_referral_reason: [
        "comportamiento_agresivo",
        "desatencion",
        "dificultades_aprendizaje",
        "otro",
      ],
      teacher_referral_status: ["pending", "in_review", "closed"],
      urgency_level: ["info", "importante", "urgente"],
    },
  },
} as const
