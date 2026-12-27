// GENERATED FILE - do not edit. Run `npm run gen:types -w @projectx/db` (introspects migrated PGlite).
// Shape follows Supabase generated types. Notes: numeric/bigint are typed `number` and timestamps/dates `string`
// as in Supabase; at runtime our drivers return int8/numeric as strings and timestamptz as Date unless cast in SQL.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      ad_reward_claims: {
        Row: {
          id: string
          user_id: string
          rule_code: string
          nonce: string
          status: string
          benefit: string
          amount: number
          period: string
          issued_at: string
          expires_at: string
          resolved_at: string | null
          outcome: string | null
        };
        Insert: {
          id?: string
          user_id: string
          rule_code: string
          nonce: string
          status?: string
          benefit: string
          amount: number
          period: string
          issued_at?: string
          expires_at: string
          resolved_at?: string | null
          outcome?: string | null
        };
        Update: {
          id?: string
          user_id?: string
          rule_code?: string
          nonce?: string
          status?: string
          benefit?: string
          amount?: number
          period?: string
          issued_at?: string
          expires_at?: string
          resolved_at?: string | null
          outcome?: string | null
        };
        Relationships: [];
      };
      ad_reward_rules: {
        Row: {
          code: string
          benefit: string
          amount: number
          daily_cap: number
          monthly_cap: number
          min_seconds: number
          label: string
          description: string
          active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        };
        Insert: {
          code: string
          benefit: string
          amount: number
          daily_cap: number
          monthly_cap: number
          min_seconds?: number
          label: string
          description: string
          active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Update: {
          code?: string
          benefit?: string
          amount?: number
          daily_cap?: number
          monthly_cap?: number
          min_seconds?: number
          label?: string
          description?: string
          active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      ai_runs: {
        Row: {
          id: string
          task: Database['public']['Enums']['ai_task']
          question_id: string | null
          solution_version_id: string | null
          job_id: string | null
          provider: string
          model: string
          prompt_id: string
          prompt_version: string
          input_hash: string
          status: Database['public']['Enums']['ai_run_status']
          output: Json | null
          error: string | null
          input_tokens: number | null
          output_tokens: number | null
          cost_usd_micros: number
          latency_ms: number | null
          created_at: string
        };
        Insert: {
          id?: string
          task: Database['public']['Enums']['ai_task']
          question_id?: string | null
          solution_version_id?: string | null
          job_id?: string | null
          provider: string
          model: string
          prompt_id: string
          prompt_version: string
          input_hash: string
          status: Database['public']['Enums']['ai_run_status']
          output?: Json | null
          error?: string | null
          input_tokens?: number | null
          output_tokens?: number | null
          cost_usd_micros?: number
          latency_ms?: number | null
          created_at?: string
        };
        Update: {
          id?: string
          task?: Database['public']['Enums']['ai_task']
          question_id?: string | null
          solution_version_id?: string | null
          job_id?: string | null
          provider?: string
          model?: string
          prompt_id?: string
          prompt_version?: string
          input_hash?: string
          status?: Database['public']['Enums']['ai_run_status']
          output?: Json | null
          error?: string | null
          input_tokens?: number | null
          output_tokens?: number | null
          cost_usd_micros?: number
          latency_ms?: number | null
          created_at?: string
        };
        Relationships: [];
      };
      analytics_daily: {
        Row: {
          day: string
          event: string
          dim: string
          count: number
        };
        Insert: {
          day: string
          event: string
          dim?: string
          count?: number
        };
        Update: {
          day?: string
          event?: string
          dim?: string
          count?: number
        };
        Relationships: [];
      };
      attempts: {
        Row: {
          id: string
          user_id: string
          question_id: string
          session_id: string | null
          client_attempt_id: string
          request_hash: string
          response: Json
          is_correct: boolean
          score: number
          time_spent_ms: number | null
          exam_id: string
          subject_id: string
          chapter_id: string
          topic_id: string | null
          activity_date: string
          submitted_at: string
          created_at: string
        };
        Insert: {
          id?: string
          user_id: string
          question_id: string
          session_id?: string | null
          client_attempt_id: string
          request_hash: string
          response: Json
          is_correct: boolean
          score: number
          time_spent_ms?: number | null
          exam_id: string
          subject_id: string
          chapter_id: string
          topic_id?: string | null
          activity_date: string
          submitted_at?: string
          created_at?: string
        };
        Update: {
          id?: string
          user_id?: string
          question_id?: string
          session_id?: string | null
          client_attempt_id?: string
          request_hash?: string
          response?: Json
          is_correct?: boolean
          score?: number
          time_spent_ms?: number | null
          exam_id?: string
          subject_id?: string
          chapter_id?: string
          topic_id?: string | null
          activity_date?: string
          submitted_at?: string
          created_at?: string
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: number
          actor_id: string | null
          actor_type: string
          action: string
          entity_type: string
          entity_id: string | null
          request_id: string | null
          ip_hash: string | null
          details: Json | null
          created_at: string
        };
        Insert: {
          id?: number
          actor_id?: string | null
          actor_type: string
          action: string
          entity_type: string
          entity_id?: string | null
          request_id?: string | null
          ip_hash?: string | null
          details?: Json | null
          created_at?: string
        };
        Update: {
          id?: number
          actor_id?: string | null
          actor_type?: string
          action?: string
          entity_type?: string
          entity_id?: string | null
          request_id?: string | null
          ip_hash?: string | null
          details?: Json | null
          created_at?: string
        };
        Relationships: [];
      };
      billing_entitlements: {
        Row: {
          id: string
          user_id: string
          source: Database['public']['Enums']['billing_entitlement_source']
          order_id: string | null
          starts_at: string
          ends_at: string
          revoked_at: string | null
          note: string | null
          created_by: string | null
          created_at: string
          product_family: string
        };
        Insert: {
          id?: string
          user_id: string
          source: Database['public']['Enums']['billing_entitlement_source']
          order_id?: string | null
          starts_at: string
          ends_at: string
          revoked_at?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
          product_family?: string
        };
        Update: {
          id?: string
          user_id?: string
          source?: Database['public']['Enums']['billing_entitlement_source']
          order_id?: string | null
          starts_at?: string
          ends_at?: string
          revoked_at?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
          product_family?: string
        };
        Relationships: [];
      };
      billing_events: {
        Row: {
          id: string
          type: string
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          payload: Json
          received_at: string
          processed_at: string | null
          outcome: string | null
          error: string | null
        };
        Insert: {
          id: string
          type: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          payload: Json
          received_at?: string
          processed_at?: string | null
          outcome?: string | null
          error?: string | null
        };
        Update: {
          id?: string
          type?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          payload?: Json
          received_at?: string
          processed_at?: string | null
          outcome?: string | null
          error?: string | null
        };
        Relationships: [];
      };
      billing_full_paper_usage: {
        Row: {
          user_id: string
          client_request_id: string
          period: string
          created_at: string
        };
        Insert: {
          user_id: string
          client_request_id: string
          period: string
          created_at?: string
        };
        Update: {
          user_id?: string
          client_request_id?: string
          period?: string
          created_at?: string
        };
        Relationships: [];
      };
      billing_orders: {
        Row: {
          id: string
          user_id: string | null
          client_request_id: string | null
          plan_code: string
          amount_paise: number
          list_price_paise: number
          currency: string
          promo_code: string | null
          payer: string
          payment_link_id: string | null
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          status: Database['public']['Enums']['billing_order_status']
          refund_requested_at: string | null
          created_at: string
          paid_at: string | null
          failed_at: string | null
          refunded_at: string | null
          receipt: string
          refunded_paise: number
        };
        Insert: {
          id?: string
          user_id?: string | null
          client_request_id?: string | null
          plan_code: string
          amount_paise: number
          list_price_paise: number
          currency?: string
          promo_code?: string | null
          payer?: string
          payment_link_id?: string | null
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: Database['public']['Enums']['billing_order_status']
          refund_requested_at?: string | null
          created_at?: string
          paid_at?: string | null
          failed_at?: string | null
          refunded_at?: string | null
          receipt: string
          refunded_paise?: number
        };
        Update: {
          id?: string
          user_id?: string | null
          client_request_id?: string | null
          plan_code?: string
          amount_paise?: number
          list_price_paise?: number
          currency?: string
          promo_code?: string | null
          payer?: string
          payment_link_id?: string | null
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: Database['public']['Enums']['billing_order_status']
          refund_requested_at?: string | null
          created_at?: string
          paid_at?: string | null
          failed_at?: string | null
          refunded_at?: string | null
          receipt?: string
          refunded_paise?: number
        };
        Relationships: [];
      };
      billing_payment_links: {
        Row: {
          id: string
          token: string
          user_id: string
          plan_code: string
          created_at: string
          expires_at: string
          paid_order_id: string | null
        };
        Insert: {
          id?: string
          token: string
          user_id: string
          plan_code: string
          created_at?: string
          expires_at: string
          paid_order_id?: string | null
        };
        Update: {
          id?: string
          token?: string
          user_id?: string
          plan_code?: string
          created_at?: string
          expires_at?: string
          paid_order_id?: string | null
        };
        Relationships: [];
      };
      billing_plans: {
        Row: {
          code: string
          name: string
          price_paise: number
          currency: string
          duration_days: number
          badge: string | null
          launch_only: boolean
          active: boolean
          sort_order: number
          features: string[]
          created_at: string
          updated_at: string
          product_family: string
        };
        Insert: {
          code: string
          name: string
          price_paise: number
          currency?: string
          duration_days: number
          badge?: string | null
          launch_only?: boolean
          active?: boolean
          sort_order?: number
          features?: string[]
          created_at?: string
          updated_at?: string
          product_family?: string
        };
        Update: {
          code?: string
          name?: string
          price_paise?: number
          currency?: string
          duration_days?: number
          badge?: string | null
          launch_only?: boolean
          active?: boolean
          sort_order?: number
          features?: string[]
          created_at?: string
          updated_at?: string
          product_family?: string
        };
        Relationships: [];
      };
      billing_promo_codes: {
        Row: {
          code: string
          percent_off: number | null
          amount_off_paise: number | null
          plan_codes: string[] | null
          max_redemptions: number | null
          redeemed: number
          new_users_only: boolean
          valid_from: string | null
          valid_to: string | null
          active: boolean
          note: string | null
          created_by: string | null
          created_at: string
        };
        Insert: {
          code: string
          percent_off?: number | null
          amount_off_paise?: number | null
          plan_codes?: string[] | null
          max_redemptions?: number | null
          redeemed?: number
          new_users_only?: boolean
          valid_from?: string | null
          valid_to?: string | null
          active?: boolean
          note?: string | null
          created_by?: string | null
          created_at?: string
        };
        Update: {
          code?: string
          percent_off?: number | null
          amount_off_paise?: number | null
          plan_codes?: string[] | null
          max_redemptions?: number | null
          redeemed?: number
          new_users_only?: boolean
          valid_from?: string | null
          valid_to?: string | null
          active?: boolean
          note?: string | null
          created_by?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      billing_promo_redemptions: {
        Row: {
          code: string
          user_id: string
          order_id: string
          created_at: string
        };
        Insert: {
          code: string
          user_id: string
          order_id: string
          created_at?: string
        };
        Update: {
          code?: string
          user_id?: string
          order_id?: string
          created_at?: string
        };
        Relationships: [];
      };
      bookmarks: {
        Row: {
          user_id: string
          question_id: string
          note: string | null
          created_at: string
        };
        Insert: {
          user_id: string
          question_id: string
          note?: string | null
          created_at?: string
        };
        Update: {
          user_id?: string
          question_id?: string
          note?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      chapters: {
        Row: {
          id: string
          subject_id: string
          slug: string
          segment: string
          name: string
          unit_number: number | null
          class_level: number | null
          description: string | null
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          subject_id: string
          slug: string
          segment: string
          name: string
          unit_number?: number | null
          class_level?: number | null
          description?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          subject_id?: string
          slug?: string
          segment?: string
          name?: string
          unit_number?: number | null
          class_level?: number | null
          description?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      daily_activity: {
        Row: {
          user_id: string
          activity_date: string
          attempts_count: number
          correct_count: number
          total_time_ms: number
          first_attempt_at: string
          last_attempt_at: string
        };
        Insert: {
          user_id: string
          activity_date: string
          attempts_count?: number
          correct_count?: number
          total_time_ms?: number
          first_attempt_at: string
          last_attempt_at: string
        };
        Update: {
          user_id?: string
          activity_date?: string
          attempts_count?: number
          correct_count?: number
          total_time_ms?: number
          first_attempt_at?: string
          last_attempt_at?: string
        };
        Relationships: [];
      };
      doubts: {
        Row: {
          id: string
          user_id: string | null
          question_id: string | null
          body: string
          upload_id: string | null
          status: Database['public']['Enums']['doubt_status']
          is_public: boolean
          ip_hash: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          user_id?: string | null
          question_id?: string | null
          body: string
          upload_id?: string | null
          status?: Database['public']['Enums']['doubt_status']
          is_public?: boolean
          ip_hash?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          user_id?: string | null
          question_id?: string | null
          body?: string
          upload_id?: string | null
          status?: Database['public']['Enums']['doubt_status']
          is_public?: boolean
          ip_hash?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      exam_papers: {
        Row: {
          id: string
          exam_id: string
          slug: string
          title: string
          year: number
          session_label: string | null
          exam_date: string | null
          shift: number | null
          paper_code: string | null
          language: string
          created_at: string
          updated_at: string
          numerical_negative_marks: number | null
          numerical_counted_per_subject: number | null
          counted_blocks: Json | null
          expected_questions: number | null
          kind: string
          access_tier: Database['public']['Enums']['access_tier']
          summary: string | null
        };
        Insert: {
          id?: string
          exam_id: string
          slug: string
          title: string
          year: number
          session_label?: string | null
          exam_date?: string | null
          shift?: number | null
          paper_code?: string | null
          language?: string
          created_at?: string
          updated_at?: string
          numerical_negative_marks?: number | null
          numerical_counted_per_subject?: number | null
          counted_blocks?: Json | null
          expected_questions?: number | null
          kind?: string
          access_tier?: Database['public']['Enums']['access_tier']
          summary?: string | null
        };
        Update: {
          id?: string
          exam_id?: string
          slug?: string
          title?: string
          year?: number
          session_label?: string | null
          exam_date?: string | null
          shift?: number | null
          paper_code?: string | null
          language?: string
          created_at?: string
          updated_at?: string
          numerical_negative_marks?: number | null
          numerical_counted_per_subject?: number | null
          counted_blocks?: Json | null
          expected_questions?: number | null
          kind?: string
          access_tier?: Database['public']['Enums']['access_tier']
          summary?: string | null
        };
        Relationships: [];
      };
      exam_test_configs: {
        Row: {
          id: string
          exam_id: string
          subject_id: string | null
          year: number
          label: string
          questions_per_test: number
          questions_to_attempt: number | null
          duration_min: number
          marks_correct: number
          marks_wrong: number
          max_subjects: number | null
          instructions: Json
          source_url: string | null
          verified: boolean
          is_active: boolean
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          exam_id: string
          subject_id?: string | null
          year: number
          label: string
          questions_per_test: number
          questions_to_attempt?: number | null
          duration_min: number
          marks_correct: number
          marks_wrong: number
          max_subjects?: number | null
          instructions?: Json
          source_url?: string | null
          verified?: boolean
          is_active?: boolean
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          exam_id?: string
          subject_id?: string | null
          year?: number
          label?: string
          questions_per_test?: number
          questions_to_attempt?: number | null
          duration_min?: number
          marks_correct?: number
          marks_wrong?: number
          max_subjects?: number | null
          instructions?: Json
          source_url?: string | null
          verified?: boolean
          is_active?: boolean
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      exams: {
        Row: {
          id: string
          code: string
          slug: string
          name: string
          short_name: string
          description: string | null
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
          product_family: string
        };
        Insert: {
          id?: string
          code: string
          slug: string
          name: string
          short_name: string
          description?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
          product_family?: string
        };
        Update: {
          id?: string
          code?: string
          slug?: string
          name?: string
          short_name?: string
          description?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
          product_family?: string
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string
          user_id: string
          kind: Database['public']['Enums']['goal_kind']
          target_value: number
          chapter_id: string | null
          is_active: boolean
          starts_on: string
          ends_on: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          user_id: string
          kind: Database['public']['Enums']['goal_kind']
          target_value: number
          chapter_id?: string | null
          is_active?: boolean
          starts_on?: string
          ends_on?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          user_id?: string
          kind?: Database['public']['Enums']['goal_kind']
          target_value?: number
          chapter_id?: string | null
          is_active?: boolean
          starts_on?: string
          ends_on?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      mistakes: {
        Row: {
          user_id: string
          question_id: string
          subject_id: string
          chapter_id: string
          wrong_count: number
          first_wrong_at: string
          last_wrong_at: string
          last_attempt_id: string | null
          resolved_at: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          user_id: string
          question_id: string
          subject_id: string
          chapter_id: string
          wrong_count?: number
          first_wrong_at: string
          last_wrong_at: string
          last_attempt_id?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          user_id?: string
          question_id?: string
          subject_id?: string
          chapter_id?: string
          wrong_count?: number
          first_wrong_at?: string
          last_wrong_at?: string
          last_attempt_id?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      mock_test_questions: {
        Row: {
          mock_test_id: string
          position: number
          question_id: string
        };
        Insert: {
          mock_test_id: string
          position: number
          question_id: string
        };
        Update: {
          mock_test_id?: string
          position?: number
          question_id?: string
        };
        Relationships: [];
      };
      mock_tests: {
        Row: {
          id: string
          exam_id: string
          subject_id: string
          slug: string
          title: string
          description: string | null
          duration_min: number
          marks_correct: number
          marks_wrong: number
          instructions: Json
          access_tier: Database['public']['Enums']['access_tier']
          publication_status: Database['public']['Enums']['publication_status']
          syllabus_version_id: string | null
          sort_order: number
          created_by: string | null
          created_at: string
          updated_at: string
          published_at: string | null
        };
        Insert: {
          id?: string
          exam_id: string
          subject_id: string
          slug: string
          title: string
          description?: string | null
          duration_min: number
          marks_correct: number
          marks_wrong: number
          instructions?: Json
          access_tier?: Database['public']['Enums']['access_tier']
          publication_status?: Database['public']['Enums']['publication_status']
          syllabus_version_id?: string | null
          sort_order?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          published_at?: string | null
        };
        Update: {
          id?: string
          exam_id?: string
          subject_id?: string
          slug?: string
          title?: string
          description?: string | null
          duration_min?: number
          marks_correct?: number
          marks_wrong?: number
          instructions?: Json
          access_tier?: Database['public']['Enums']['access_tier']
          publication_status?: Database['public']['Enums']['publication_status']
          syllabus_version_id?: string | null
          sort_order?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          published_at?: string | null
        };
        Relationships: [];
      };
      official_answer_keys: {
        Row: {
          id: string
          source_document_id: string
          paper_id: string
          question_number: string | null
          external_question_id: string | null
          raw_answer: string
          normalized_answer: Json
          is_dropped: boolean
          question_id: string | null
          created_at: string
        };
        Insert: {
          id?: string
          source_document_id: string
          paper_id: string
          question_number?: string | null
          external_question_id?: string | null
          raw_answer: string
          normalized_answer: Json
          is_dropped?: boolean
          question_id?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          source_document_id?: string
          paper_id?: string
          question_number?: string | null
          external_question_id?: string | null
          raw_answer?: string
          normalized_answer?: Json
          is_dropped?: boolean
          question_id?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      pipeline_job_events: {
        Row: {
          id: number
          job_id: string
          level: Database['public']['Enums']['job_event_level']
          stage: string | null
          message: string
          data: Json | null
          created_at: string
        };
        Insert: {
          id?: number
          job_id: string
          level: Database['public']['Enums']['job_event_level']
          stage?: string | null
          message: string
          data?: Json | null
          created_at?: string
        };
        Update: {
          id?: number
          job_id?: string
          level?: Database['public']['Enums']['job_event_level']
          stage?: string | null
          message?: string
          data?: Json | null
          created_at?: string
        };
        Relationships: [];
      };
      pipeline_jobs: {
        Row: {
          id: string
          kind: Database['public']['Enums']['job_kind']
          idempotency_key: string
          status: Database['public']['Enums']['job_status']
          priority: number
          payload: Json
          result: Json | null
          attempts: number
          max_attempts: number
          run_after: string
          locked_by: string | null
          locked_at: string | null
          lease_expires_at: string | null
          last_error: string | null
          source_document_id: string | null
          question_id: string | null
          created_by: string | null
          created_at: string
          updated_at: string
          started_at: string | null
          finished_at: string | null
        };
        Insert: {
          id?: string
          kind: Database['public']['Enums']['job_kind']
          idempotency_key: string
          status?: Database['public']['Enums']['job_status']
          priority?: number
          payload?: Json
          result?: Json | null
          attempts?: number
          max_attempts?: number
          run_after?: string
          locked_by?: string | null
          locked_at?: string | null
          lease_expires_at?: string | null
          last_error?: string | null
          source_document_id?: string | null
          question_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          started_at?: string | null
          finished_at?: string | null
        };
        Update: {
          id?: string
          kind?: Database['public']['Enums']['job_kind']
          idempotency_key?: string
          status?: Database['public']['Enums']['job_status']
          priority?: number
          payload?: Json
          result?: Json | null
          attempts?: number
          max_attempts?: number
          run_after?: string
          locked_by?: string | null
          locked_at?: string | null
          lease_expires_at?: string | null
          last_error?: string | null
          source_document_id?: string | null
          question_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
          started_at?: string | null
          finished_at?: string | null
        };
        Relationships: [];
      };
      practice_sessions: {
        Row: {
          id: string
          user_id: string
          client_request_id: string
          mode: Database['public']['Enums']['practice_mode']
          exam_id: string
          subject_id: string | null
          chapter_id: string | null
          topic_id: string | null
          paper_id: string | null
          filters: Json
          question_ids: string[]
          status: Database['public']['Enums']['session_status']
          attempted_count: number
          correct_count: number
          score: number
          started_at: string
          completed_at: string | null
          last_activity_at: string
          created_at: string
          updated_at: string
          ui_mode: string
          time_limit_sec: number | null
          mock_test_id: string | null
        };
        Insert: {
          id?: string
          user_id: string
          client_request_id: string
          mode: Database['public']['Enums']['practice_mode']
          exam_id: string
          subject_id?: string | null
          chapter_id?: string | null
          topic_id?: string | null
          paper_id?: string | null
          filters?: Json
          question_ids: string[]
          status?: Database['public']['Enums']['session_status']
          attempted_count?: number
          correct_count?: number
          score?: number
          started_at?: string
          completed_at?: string | null
          last_activity_at?: string
          created_at?: string
          updated_at?: string
          ui_mode?: string
          time_limit_sec?: number | null
          mock_test_id?: string | null
        };
        Update: {
          id?: string
          user_id?: string
          client_request_id?: string
          mode?: Database['public']['Enums']['practice_mode']
          exam_id?: string
          subject_id?: string | null
          chapter_id?: string | null
          topic_id?: string | null
          paper_id?: string | null
          filters?: Json
          question_ids?: string[]
          status?: Database['public']['Enums']['session_status']
          attempted_count?: number
          correct_count?: number
          score?: number
          started_at?: string
          completed_at?: string | null
          last_activity_at?: string
          created_at?: string
          updated_at?: string
          ui_mode?: string
          time_limit_sec?: number | null
          mock_test_id?: string | null
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string
          display_name: string | null
          timezone: string
          target_exam_id: string | null
          target_year: number | null
          daily_goal_attempts: number
          onboarding_completed_at: string | null
          created_at: string
          updated_at: string
          class_level: string | null
          leaderboard_visibility: string
          last_seen_release: string | null
          leaderboard_alias: string | null
          consent_basis: string | null
          terms_version: string | null
          terms_accepted_at: string | null
        };
        Insert: {
          id: string
          display_name?: string | null
          timezone?: string
          target_exam_id?: string | null
          target_year?: number | null
          daily_goal_attempts?: number
          onboarding_completed_at?: string | null
          created_at?: string
          updated_at?: string
          class_level?: string | null
          leaderboard_visibility?: string
          last_seen_release?: string | null
          leaderboard_alias?: string | null
          consent_basis?: string | null
          terms_version?: string | null
          terms_accepted_at?: string | null
        };
        Update: {
          id?: string
          display_name?: string | null
          timezone?: string
          target_exam_id?: string | null
          target_year?: number | null
          daily_goal_attempts?: number
          onboarding_completed_at?: string | null
          created_at?: string
          updated_at?: string
          class_level?: string | null
          leaderboard_visibility?: string
          last_seen_release?: string | null
          leaderboard_alias?: string | null
          consent_basis?: string | null
          terms_version?: string | null
          terms_accepted_at?: string | null
        };
        Relationships: [];
      };
      question_assets: {
        Row: {
          id: string
          question_id: string | null
          solution_version_id: string | null
          source_question_id: string | null
          kind: Database['public']['Enums']['asset_kind']
          bucket: Database['public']['Enums']['storage_bucket']
          r2_key: string
          mime_type: string
          width: number | null
          height: number | null
          bytes: number | null
          sha256: string
          alt_text: string | null
          created_at: string
        };
        Insert: {
          id?: string
          question_id?: string | null
          solution_version_id?: string | null
          source_question_id?: string | null
          kind: Database['public']['Enums']['asset_kind']
          bucket: Database['public']['Enums']['storage_bucket']
          r2_key: string
          mime_type: string
          width?: number | null
          height?: number | null
          bytes?: number | null
          sha256: string
          alt_text?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          question_id?: string | null
          solution_version_id?: string | null
          source_question_id?: string | null
          kind?: Database['public']['Enums']['asset_kind']
          bucket?: Database['public']['Enums']['storage_bucket']
          r2_key?: string
          mime_type?: string
          width?: number | null
          height?: number | null
          bytes?: number | null
          sha256?: string
          alt_text?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      question_families: {
        Row: {
          id: string
          number: number
          exam_id: string
          subject_id: string
          chapter_id: string
          title: string
          signature: string
          difficulty: Database['public']['Enums']['difficulty'] | null
          access_tier: Database['public']['Enums']['access_tier']
          attempts: number
          attempters: number
          solvers: number
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          number?: number
          exam_id: string
          subject_id: string
          chapter_id: string
          title: string
          signature: string
          difficulty?: Database['public']['Enums']['difficulty'] | null
          access_tier?: Database['public']['Enums']['access_tier']
          attempts?: number
          attempters?: number
          solvers?: number
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          number?: number
          exam_id?: string
          subject_id?: string
          chapter_id?: string
          title?: string
          signature?: string
          difficulty?: Database['public']['Enums']['difficulty'] | null
          access_tier?: Database['public']['Enums']['access_tier']
          attempts?: number
          attempters?: number
          solvers?: number
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      question_options: {
        Row: {
          id: string
          question_id: string
          label: string
          sort_order: number
          content: Json
          content_text: string
          external_option_id: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          question_id: string
          label: string
          sort_order: number
          content: Json
          content_text: string
          external_option_id?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          question_id?: string
          label?: string
          sort_order?: number
          content?: Json
          content_text?: string
          external_option_id?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      question_pattern_questions: {
        Row: {
          question_id: string
          pattern_id: string
          is_representative: boolean
        };
        Insert: {
          question_id: string
          pattern_id: string
          is_representative?: boolean
        };
        Update: {
          question_id?: string
          pattern_id?: string
          is_representative?: boolean
        };
        Relationships: [];
      };
      question_patterns: {
        Row: {
          id: string
          chapter_id: string
          slug: string
          title: string
          asks: string
          concepts: Json
          formulas: Json
          approach: Json
          traps: Json
          access_tier: Database['public']['Enums']['access_tier']
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          chapter_id: string
          slug: string
          title: string
          asks: string
          concepts?: Json
          formulas?: Json
          approach?: Json
          traps?: Json
          access_tier?: Database['public']['Enums']['access_tier']
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          chapter_id?: string
          slug?: string
          title?: string
          asks?: string
          concepts?: Json
          formulas?: Json
          approach?: Json
          traps?: Json
          access_tier?: Database['public']['Enums']['access_tier']
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string
          slug: string
          exam_id: string
          subject_id: string | null
          chapter_id: string | null
          topic_id: string | null
          paper_id: string | null
          origin: Database['public']['Enums']['question_origin']
          question_type: Database['public']['Enums']['question_type']
          marking_scheme: Database['public']['Enums']['marking_scheme']
          difficulty: Database['public']['Enums']['difficulty'] | null
          marks: number
          negative_marks: number
          year: number | null
          shift: number | null
          session_label: string | null
          question_number: string | null
          question_text: string
          structured_content: Json
          answer_key: Json | null
          answer_key_source: Database['public']['Enums']['answer_key_source'] | null
          source_id: string | null
          source_question_id: string | null
          content_hash: string | null
          dedupe_text: string | null
          ingestion_status: Database['public']['Enums']['ingestion_status']
          verification_status: Database['public']['Enums']['verification_status']
          publication_status: Database['public']['Enums']['publication_status']
          indexability: Database['public']['Enums']['indexability']
          sitemap_include: boolean
          access_tier: Database['public']['Enums']['access_tier']
          current_solution_id: string | null
          seo_title: string | null
          seo_description: string | null
          search_tsv: string | null
          is_indexable: boolean | null
          row_version: number
          created_by: string | null
          created_at: string
          updated_at: string
          published_at: string | null
          first_published_at: string | null
          archived_at: string | null
          family_id: string | null
          difficulty_source: string | null
          difficulty_set_by: string | null
          difficulty_set_at: string | null
          paper_only: boolean
          topic_label: string | null
          estimated_time_sec: number | null
        };
        Insert: {
          id?: string
          slug: string
          exam_id: string
          subject_id?: string | null
          chapter_id?: string | null
          topic_id?: string | null
          paper_id?: string | null
          origin: Database['public']['Enums']['question_origin']
          question_type: Database['public']['Enums']['question_type']
          marking_scheme?: Database['public']['Enums']['marking_scheme']
          difficulty?: Database['public']['Enums']['difficulty'] | null
          marks?: number
          negative_marks?: number
          year?: number | null
          shift?: number | null
          session_label?: string | null
          question_number?: string | null
          question_text: string
          structured_content: Json
          answer_key?: Json | null
          answer_key_source?: Database['public']['Enums']['answer_key_source'] | null
          source_id?: string | null
          source_question_id?: string | null
          content_hash?: string | null
          dedupe_text?: string | null
          ingestion_status?: Database['public']['Enums']['ingestion_status']
          verification_status?: Database['public']['Enums']['verification_status']
          publication_status?: Database['public']['Enums']['publication_status']
          indexability?: Database['public']['Enums']['indexability']
          sitemap_include?: boolean
          access_tier?: Database['public']['Enums']['access_tier']
          current_solution_id?: string | null
          seo_title?: string | null
          seo_description?: string | null
          search_tsv?: string | null
          row_version?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          published_at?: string | null
          first_published_at?: string | null
          archived_at?: string | null
          family_id?: string | null
          difficulty_source?: string | null
          difficulty_set_by?: string | null
          difficulty_set_at?: string | null
          paper_only?: boolean
          topic_label?: string | null
          estimated_time_sec?: number | null
        };
        Update: {
          id?: string
          slug?: string
          exam_id?: string
          subject_id?: string | null
          chapter_id?: string | null
          topic_id?: string | null
          paper_id?: string | null
          origin?: Database['public']['Enums']['question_origin']
          question_type?: Database['public']['Enums']['question_type']
          marking_scheme?: Database['public']['Enums']['marking_scheme']
          difficulty?: Database['public']['Enums']['difficulty'] | null
          marks?: number
          negative_marks?: number
          year?: number | null
          shift?: number | null
          session_label?: string | null
          question_number?: string | null
          question_text?: string
          structured_content?: Json
          answer_key?: Json | null
          answer_key_source?: Database['public']['Enums']['answer_key_source'] | null
          source_id?: string | null
          source_question_id?: string | null
          content_hash?: string | null
          dedupe_text?: string | null
          ingestion_status?: Database['public']['Enums']['ingestion_status']
          verification_status?: Database['public']['Enums']['verification_status']
          publication_status?: Database['public']['Enums']['publication_status']
          indexability?: Database['public']['Enums']['indexability']
          sitemap_include?: boolean
          access_tier?: Database['public']['Enums']['access_tier']
          current_solution_id?: string | null
          seo_title?: string | null
          seo_description?: string | null
          search_tsv?: string | null
          row_version?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
          published_at?: string | null
          first_published_at?: string | null
          archived_at?: string | null
          family_id?: string | null
          difficulty_source?: string | null
          difficulty_set_by?: string | null
          difficulty_set_at?: string | null
          paper_only?: boolean
          topic_label?: string | null
          estimated_time_sec?: number | null
        };
        Relationships: [];
      };
      referral_codes: {
        Row: {
          user_id: string
          code: string
          created_at: string
        };
        Insert: {
          user_id: string
          code: string
          created_at?: string
        };
        Update: {
          user_id?: string
          code?: string
          created_at?: string
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          id: string
          referrer_id: string | null
          referee_id: string
          code: string
          referee_email_norm: string | null
          status: string
          referrer_reward: string | null
          referrer_entitlement_id: string | null
          referee_entitlement_id: string | null
          created_at: string
          qualified_at: string | null
          rejected_at: string | null
          reject_reason: string | null
        };
        Insert: {
          id?: string
          referrer_id?: string | null
          referee_id: string
          code: string
          referee_email_norm?: string | null
          status?: string
          referrer_reward?: string | null
          referrer_entitlement_id?: string | null
          referee_entitlement_id?: string | null
          created_at?: string
          qualified_at?: string | null
          rejected_at?: string | null
          reject_reason?: string | null
        };
        Update: {
          id?: string
          referrer_id?: string | null
          referee_id?: string
          code?: string
          referee_email_norm?: string | null
          status?: string
          referrer_reward?: string | null
          referrer_entitlement_id?: string | null
          referee_entitlement_id?: string | null
          created_at?: string
          qualified_at?: string | null
          rejected_at?: string | null
          reject_reason?: string | null
        };
        Relationships: [];
      };
      review_events: {
        Row: {
          id: number
          question_id: string
          solution_version_id: string | null
          actor_id: string | null
          action: Database['public']['Enums']['review_action']
          from_verification_status: Database['public']['Enums']['verification_status'] | null
          to_verification_status: Database['public']['Enums']['verification_status'] | null
          from_publication_status: Database['public']['Enums']['publication_status'] | null
          to_publication_status: Database['public']['Enums']['publication_status'] | null
          note: string | null
          created_at: string
        };
        Insert: {
          id?: number
          question_id: string
          solution_version_id?: string | null
          actor_id?: string | null
          action: Database['public']['Enums']['review_action']
          from_verification_status?: Database['public']['Enums']['verification_status'] | null
          to_verification_status?: Database['public']['Enums']['verification_status'] | null
          from_publication_status?: Database['public']['Enums']['publication_status'] | null
          to_publication_status?: Database['public']['Enums']['publication_status'] | null
          note?: string | null
          created_at?: string
        };
        Update: {
          id?: number
          question_id?: string
          solution_version_id?: string | null
          actor_id?: string | null
          action?: Database['public']['Enums']['review_action']
          from_verification_status?: Database['public']['Enums']['verification_status'] | null
          to_verification_status?: Database['public']['Enums']['verification_status'] | null
          from_publication_status?: Database['public']['Enums']['publication_status'] | null
          to_publication_status?: Database['public']['Enums']['publication_status'] | null
          note?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      slug_redirects: {
        Row: {
          old_slug: string
          question_id: string
          created_at: string
        };
        Insert: {
          old_slug: string
          question_id: string
          created_at?: string
        };
        Update: {
          old_slug?: string
          question_id?: string
          created_at?: string
        };
        Relationships: [];
      };
      solution_versions: {
        Row: {
          id: string
          question_id: string
          version: number
          final_answer: Json
          summary: string | null
          steps: Json
          formulas: Json
          concepts: string[]
          alternatives: Json
          shortcuts: Json
          common_mistakes: Json
          sympy_checks: Json
          provenance: Database['public']['Enums']['solution_provenance']
          ai_run_id: string | null
          based_on_version_id: string | null
          author_id: string | null
          edit_note: string | null
          review_status: Database['public']['Enums']['solution_review_status']
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        };
        Insert: {
          id?: string
          question_id: string
          version: number
          final_answer: Json
          summary?: string | null
          steps: Json
          formulas?: Json
          concepts?: string[]
          alternatives?: Json
          shortcuts?: Json
          common_mistakes?: Json
          sympy_checks?: Json
          provenance: Database['public']['Enums']['solution_provenance']
          ai_run_id?: string | null
          based_on_version_id?: string | null
          author_id?: string | null
          edit_note?: string | null
          review_status?: Database['public']['Enums']['solution_review_status']
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          question_id?: string
          version?: number
          final_answer?: Json
          summary?: string | null
          steps?: Json
          formulas?: Json
          concepts?: string[]
          alternatives?: Json
          shortcuts?: Json
          common_mistakes?: Json
          sympy_checks?: Json
          provenance?: Database['public']['Enums']['solution_provenance']
          ai_run_id?: string | null
          based_on_version_id?: string | null
          author_id?: string | null
          edit_note?: string | null
          review_status?: Database['public']['Enums']['solution_review_status']
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      source_documents: {
        Row: {
          id: string
          source_id: string
          paper_id: string | null
          kind: Database['public']['Enums']['source_document_kind']
          bucket: Database['public']['Enums']['storage_bucket']
          r2_key: string
          original_filename: string
          mime_type: string
          bytes: number
          sha256: string
          page_count: number | null
          uploaded_by: string | null
          created_at: string
        };
        Insert: {
          id?: string
          source_id: string
          paper_id?: string | null
          kind: Database['public']['Enums']['source_document_kind']
          bucket?: Database['public']['Enums']['storage_bucket']
          r2_key: string
          original_filename: string
          mime_type: string
          bytes: number
          sha256: string
          page_count?: number | null
          uploaded_by?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          source_id?: string
          paper_id?: string | null
          kind?: Database['public']['Enums']['source_document_kind']
          bucket?: Database['public']['Enums']['storage_bucket']
          r2_key?: string
          original_filename?: string
          mime_type?: string
          bytes?: number
          sha256?: string
          page_count?: number | null
          uploaded_by?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      source_questions: {
        Row: {
          id: string
          source_document_id: string
          job_id: string | null
          question_number: string
          external_question_id: string | null
          page_start: number
          page_end: number
          status: Database['public']['Enums']['source_question_status']
          normalized: Json
          normalized_text: string
          content_hash: string
          extraction_method: string
          ocr_mean_confidence: number | null
          warnings: string[]
          duplicate_of_question_id: string | null
          possible_duplicate_of: string | null
          duplicate_similarity: number | null
          promoted_question_id: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          source_document_id: string
          job_id?: string | null
          question_number: string
          external_question_id?: string | null
          page_start: number
          page_end: number
          status?: Database['public']['Enums']['source_question_status']
          normalized: Json
          normalized_text: string
          content_hash: string
          extraction_method: string
          ocr_mean_confidence?: number | null
          warnings?: string[]
          duplicate_of_question_id?: string | null
          possible_duplicate_of?: string | null
          duplicate_similarity?: number | null
          promoted_question_id?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          source_document_id?: string
          job_id?: string | null
          question_number?: string
          external_question_id?: string | null
          page_start?: number
          page_end?: number
          status?: Database['public']['Enums']['source_question_status']
          normalized?: Json
          normalized_text?: string
          content_hash?: string
          extraction_method?: string
          ocr_mean_confidence?: number | null
          warnings?: string[]
          duplicate_of_question_id?: string | null
          possible_duplicate_of?: string | null
          duplicate_similarity?: number | null
          promoted_question_id?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      sources: {
        Row: {
          id: string
          code: string
          name: string
          kind: Database['public']['Enums']['source_kind']
          publisher: string | null
          homepage_url: string | null
          license_name: string | null
          license_url: string | null
          reuse_permitted: boolean
          attribution_text: string | null
          approved_by: string | null
          approved_at: string | null
          notes: string | null
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          code: string
          name: string
          kind: Database['public']['Enums']['source_kind']
          publisher?: string | null
          homepage_url?: string | null
          license_name?: string | null
          license_url?: string | null
          reuse_permitted?: boolean
          attribution_text?: string | null
          approved_by?: string | null
          approved_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          code?: string
          name?: string
          kind?: Database['public']['Enums']['source_kind']
          publisher?: string | null
          homepage_url?: string | null
          license_name?: string | null
          license_url?: string | null
          reuse_permitted?: boolean
          attribution_text?: string | null
          approved_by?: string | null
          approved_at?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      streaks: {
        Row: {
          user_id: string
          current_streak: number
          longest_streak: number
          last_active_date: string | null
          updated_at: string
        };
        Insert: {
          user_id: string
          current_streak?: number
          longest_streak?: number
          last_active_date?: string | null
          updated_at?: string
        };
        Update: {
          user_id?: string
          current_streak?: number
          longest_streak?: number
          last_active_date?: string | null
          updated_at?: string
        };
        Relationships: [];
      };
      study_plans: {
        Row: {
          id: string
          user_id: string
          exam_id: string
          client_request_id: string
          status: string
          diagnostic_session_id: string
          chapter_ids: string[]
          starts_on: string
          days: number
          daily_minutes: number
          seed: string
          plan_days: Json
          item_sessions: Json
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          user_id: string
          exam_id: string
          client_request_id: string
          status?: string
          diagnostic_session_id: string
          chapter_ids: string[]
          starts_on: string
          days: number
          daily_minutes: number
          seed: string
          plan_days: Json
          item_sessions?: Json
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          user_id?: string
          exam_id?: string
          client_request_id?: string
          status?: string
          diagnostic_session_id?: string
          chapter_ids?: string[]
          starts_on?: string
          days?: number
          daily_minutes?: number
          seed?: string
          plan_days?: Json
          item_sessions?: Json
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string
          exam_id: string
          code: string
          slug: string
          segment: string
          name: string
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
          official_code: string | null
          category: string | null
          description: string | null
          current_syllabus_id: string | null
        };
        Insert: {
          id?: string
          exam_id: string
          code: string
          slug: string
          segment: string
          name: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
          official_code?: string | null
          category?: string | null
          description?: string | null
          current_syllabus_id?: string | null
        };
        Update: {
          id?: string
          exam_id?: string
          code?: string
          slug?: string
          segment?: string
          name?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
          official_code?: string | null
          category?: string | null
          description?: string | null
          current_syllabus_id?: string | null
        };
        Relationships: [];
      };
      syllabus_versions: {
        Row: {
          id: string
          exam_id: string
          subject_id: string
          label: string
          official_year: number
          target_year: number
          is_provisional: boolean | null
          source_url: string | null
          source_title: string | null
          verified: boolean
          notes: string | null
          units: Json
          imported_by: string | null
          created_at: string
        };
        Insert: {
          id?: string
          exam_id: string
          subject_id: string
          label: string
          official_year: number
          target_year: number
          source_url?: string | null
          source_title?: string | null
          verified?: boolean
          notes?: string | null
          units: Json
          imported_by?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          exam_id?: string
          subject_id?: string
          label?: string
          official_year?: number
          target_year?: number
          source_url?: string | null
          source_title?: string | null
          verified?: boolean
          notes?: string | null
          units?: Json
          imported_by?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      topics: {
        Row: {
          id: string
          chapter_id: string
          slug: string
          segment: string
          name: string
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        };
        Insert: {
          id?: string
          chapter_id: string
          slug: string
          segment: string
          name: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Update: {
          id?: string
          chapter_id?: string
          slug?: string
          segment?: string
          name?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      usage_counters: {
        Row: {
          day: string
          metric: string
          value: number
          updated_at: string
        };
        Insert: {
          day: string
          metric: string
          value?: number
          updated_at?: string
        };
        Update: {
          day?: string
          metric?: string
          value?: number
          updated_at?: string
        };
        Relationships: [];
      };
      user_chapter_stats: {
        Row: {
          user_id: string
          chapter_id: string
          subject_id: string
          exam_id: string
          attempts_count: number
          correct_count: number
          total_time_ms: number
          last_attempt_at: string
        };
        Insert: {
          user_id: string
          chapter_id: string
          subject_id: string
          exam_id: string
          attempts_count?: number
          correct_count?: number
          total_time_ms?: number
          last_attempt_at: string
        };
        Update: {
          user_id?: string
          chapter_id?: string
          subject_id?: string
          exam_id?: string
          attempts_count?: number
          correct_count?: number
          total_time_ms?: number
          last_attempt_at?: string
        };
        Relationships: [];
      };
      user_exam_preferences: {
        Row: {
          user_id: string
          exam_id: string
          is_primary: boolean
          target_year: number | null
          created_at: string
          updated_at: string
        };
        Insert: {
          user_id: string
          exam_id: string
          is_primary?: boolean
          target_year?: number | null
          created_at?: string
          updated_at?: string
        };
        Update: {
          user_id?: string
          exam_id?: string
          is_primary?: boolean
          target_year?: number | null
          created_at?: string
          updated_at?: string
        };
        Relationships: [];
      };
      user_exam_subjects: {
        Row: {
          user_id: string
          exam_id: string
          subject_id: string
          created_at: string
        };
        Insert: {
          user_id: string
          exam_id: string
          subject_id: string
          created_at?: string
        };
        Update: {
          user_id?: string
          exam_id?: string
          subject_id?: string
          created_at?: string
        };
        Relationships: [];
      };
      user_family_status: {
        Row: {
          user_id: string
          family_id: string
          attempts: number
          first_attempt_at: string
          last_attempt_at: string
          solved_at: string | null
        };
        Insert: {
          user_id: string
          family_id: string
          attempts?: number
          first_attempt_at: string
          last_attempt_at: string
          solved_at?: string | null
        };
        Update: {
          user_id?: string
          family_id?: string
          attempts?: number
          first_attempt_at?: string
          last_attempt_at?: string
          solved_at?: string | null
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          user_id: string
          role: Database['public']['Enums']['app_role']
          granted_by: string | null
          created_at: string
        };
        Insert: {
          user_id: string
          role: Database['public']['Enums']['app_role']
          granted_by?: string | null
          created_at?: string
        };
        Update: {
          user_id?: string
          role?: Database['public']['Enums']['app_role']
          granted_by?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      user_uploads: {
        Row: {
          id: string
          user_id: string
          purpose: Database['public']['Enums']['upload_purpose']
          bucket: Database['public']['Enums']['storage_bucket']
          r2_key: string
          mime_type: string
          bytes: number
          sha256: string
          status: Database['public']['Enums']['upload_status']
          created_at: string
        };
        Insert: {
          id?: string
          user_id: string
          purpose: Database['public']['Enums']['upload_purpose']
          bucket?: Database['public']['Enums']['storage_bucket']
          r2_key: string
          mime_type: string
          bytes: number
          sha256: string
          status?: Database['public']['Enums']['upload_status']
          created_at?: string
        };
        Update: {
          id?: string
          user_id?: string
          purpose?: Database['public']['Enums']['upload_purpose']
          bucket?: Database['public']['Enums']['storage_bucket']
          r2_key?: string
          mime_type?: string
          bytes?: number
          sha256?: string
          status?: Database['public']['Enums']['upload_status']
          created_at?: string
        };
        Relationships: [];
      };
      user_xp: {
        Row: {
          user_id: string
          total_xp: number
          reached_at: string
        };
        Insert: {
          user_id: string
          total_xp?: number
          reached_at?: string
        };
        Update: {
          user_id?: string
          total_xp?: number
          reached_at?: string
        };
        Relationships: [];
      };
      user_xp_weekly: {
        Row: {
          week_start: string
          user_id: string
          xp: number
          reached_at: string
        };
        Insert: {
          week_start: string
          user_id: string
          xp?: number
          reached_at?: string
        };
        Update: {
          week_start?: string
          user_id?: string
          xp?: number
          reached_at?: string
        };
        Relationships: [];
      };
      verification_checks: {
        Row: {
          id: string
          verification_run_id: string
          kind: Database['public']['Enums']['check_kind']
          result: Database['public']['Enums']['check_result']
          details: Json
          ai_run_id: string | null
          created_at: string
        };
        Insert: {
          id?: string
          verification_run_id: string
          kind: Database['public']['Enums']['check_kind']
          result: Database['public']['Enums']['check_result']
          details?: Json
          ai_run_id?: string | null
          created_at?: string
        };
        Update: {
          id?: string
          verification_run_id?: string
          kind?: Database['public']['Enums']['check_kind']
          result?: Database['public']['Enums']['check_result']
          details?: Json
          ai_run_id?: string | null
          created_at?: string
        };
        Relationships: [];
      };
      verification_runs: {
        Row: {
          id: string
          question_id: string
          solution_version_id: string | null
          job_id: string | null
          rules_version: string
          outcome: Database['public']['Enums']['verification_outcome'] | null
          resulting_status: Database['public']['Enums']['verification_status'] | null
          reasons: string[]
          started_at: string
          finished_at: string | null
        };
        Insert: {
          id?: string
          question_id: string
          solution_version_id?: string | null
          job_id?: string | null
          rules_version: string
          outcome?: Database['public']['Enums']['verification_outcome'] | null
          resulting_status?: Database['public']['Enums']['verification_status'] | null
          reasons?: string[]
          started_at?: string
          finished_at?: string | null
        };
        Update: {
          id?: string
          question_id?: string
          solution_version_id?: string | null
          job_id?: string | null
          rules_version?: string
          outcome?: Database['public']['Enums']['verification_outcome'] | null
          resulting_status?: Database['public']['Enums']['verification_status'] | null
          reasons?: string[]
          started_at?: string
          finished_at?: string | null
        };
        Relationships: [];
      };
      xp_events: {
        Row: {
          user_id: string
          kind: string
          ref: string
          xp: number
          day: string
          attempt_id: string | null
          session_id: string | null
          created_at: string
        };
        Insert: {
          user_id: string
          kind: string
          ref: string
          xp: number
          day: string
          attempt_id?: string | null
          session_id?: string | null
          created_at?: string
        };
        Update: {
          user_id?: string
          kind?: string
          ref?: string
          xp?: number
          day?: string
          attempt_id?: string | null
          session_id?: string | null
          created_at?: string
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: {
      access_tier: 'FREE' | 'PREMIUM';
      ai_run_status: 'SUCCEEDED' | 'FAILED' | 'SCHEMA_INVALID' | 'BLOCKED';
      ai_task: 'CLASSIFY' | 'ANSWER' | 'SOLVE' | 'ALTERNATIVES' | 'CRITIQUE' | 'QUALITY' | 'SEO_META';
      answer_key_source: 'OFFICIAL' | 'HUMAN' | 'AI_CONSENSUS';
      app_role: 'ADMIN' | 'REVIEWER';
      asset_kind: 'IMAGE' | 'DIAGRAM' | 'TABLE_IMAGE' | 'ORIGINAL_CROP';
      billing_entitlement_source: 'PURCHASE' | 'PROMO' | 'SUPPORT_GRANT' | 'REFERRAL';
      billing_order_status: 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';
      check_kind: 'OFFICIAL_KEY_MATCH' | 'INDEPENDENT_ANSWER_AGREEMENT' | 'SYMPY_CHECK' | 'AI_CRITIQUE' | 'CONTENT_COMPLETENESS' | 'CLASSIFICATION_CONFIDENCE';
      check_result: 'PASS' | 'FAIL' | 'INCONCLUSIVE' | 'SKIPPED' | 'ERROR';
      difficulty: 'EASY' | 'MEDIUM' | 'HARD';
      doubt_status: 'OPEN' | 'ANSWERED' | 'CLOSED' | 'SPAM';
      goal_kind: 'DAILY_ATTEMPTS' | 'WEEKLY_ATTEMPTS' | 'CHAPTER_ACCURACY';
      indexability: 'AUTO' | 'NOINDEX';
      ingestion_status: 'IMPORTED' | 'CLASSIFIED' | 'SOLVED' | 'CHECKED' | 'NEEDS_ATTENTION';
      job_event_level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
      job_kind: 'PROCESS_DOCUMENT' | 'PARSE_ANSWER_KEY' | 'AI_CLASSIFY' | 'AI_SOLVE' | 'AI_VERIFY' | 'AI_SEO';
      job_status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'DEAD' | 'CANCELLED';
      marking_scheme: 'STANDARD' | 'PARTIAL_MULTI';
      practice_mode: 'SUBJECT' | 'CHAPTER' | 'TOPIC' | 'MIXED' | 'PYQ_PAPER' | 'MISTAKES' | 'BOOKMARKS';
      publication_status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
      question_origin: 'PYQ' | 'AI_GENERATED' | 'EDITORIAL';
      question_type: 'SINGLE_MCQ' | 'MULTI_MCQ' | 'NUMERICAL';
      review_action: 'APPROVE' | 'REJECT_SOLUTION' | 'REJECT_QUESTION' | 'EDIT_CONTENT' | 'EDIT_SOLUTION' | 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE' | 'RESTORE' | 'MARK_DISPUTED' | 'RESOLVE_DISPUTE' | 'SET_INDEXABILITY' | 'REQUEST_REVERIFY';
      session_status: 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
      solution_provenance: 'AI_GENERATED' | 'AI_HUMAN_EDITED' | 'HUMAN_AUTHORED' | 'OFFICIAL';
      solution_review_status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUPERSEDED';
      source_document_kind: 'QUESTION_PAPER' | 'ANSWER_KEY' | 'OTHER';
      source_kind: 'OFFICIAL_EXAM_BODY' | 'LICENSED_PUBLISHER' | 'EDITORIAL_TEAM' | 'AI_GENERATION';
      source_question_status: 'EXTRACTED' | 'NORMALIZED' | 'DUPLICATE' | 'PROMOTED' | 'REJECTED';
      storage_bucket: 'SOURCE_DOCS' | 'PUBLIC_ASSETS' | 'USER_UPLOADS';
      upload_purpose: 'DOUBT_ATTACHMENT';
      upload_status: 'CONFIRMED' | 'REJECTED' | 'DELETED';
      verification_outcome: 'PASSED' | 'NEEDS_REVIEW' | 'FAILED';
      verification_status: 'PENDING' | 'AUTOMATED_CHECKS_PASSED' | 'OFFICIAL_KEY_MATCHED' | 'HUMAN_REVIEW_REQUIRED' | 'HUMAN_VERIFIED' | 'DISPUTED';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export const enumValues = {
  access_tier: ['FREE', 'PREMIUM'],
  ai_run_status: ['SUCCEEDED', 'FAILED', 'SCHEMA_INVALID', 'BLOCKED'],
  ai_task: ['CLASSIFY', 'ANSWER', 'SOLVE', 'ALTERNATIVES', 'CRITIQUE', 'QUALITY', 'SEO_META'],
  answer_key_source: ['OFFICIAL', 'HUMAN', 'AI_CONSENSUS'],
  app_role: ['ADMIN', 'REVIEWER'],
  asset_kind: ['IMAGE', 'DIAGRAM', 'TABLE_IMAGE', 'ORIGINAL_CROP'],
  billing_entitlement_source: ['PURCHASE', 'PROMO', 'SUPPORT_GRANT', 'REFERRAL'],
  billing_order_status: ['CREATED', 'PAID', 'FAILED', 'REFUNDED'],
  check_kind: ['OFFICIAL_KEY_MATCH', 'INDEPENDENT_ANSWER_AGREEMENT', 'SYMPY_CHECK', 'AI_CRITIQUE', 'CONTENT_COMPLETENESS', 'CLASSIFICATION_CONFIDENCE'],
  check_result: ['PASS', 'FAIL', 'INCONCLUSIVE', 'SKIPPED', 'ERROR'],
  difficulty: ['EASY', 'MEDIUM', 'HARD'],
  doubt_status: ['OPEN', 'ANSWERED', 'CLOSED', 'SPAM'],
  goal_kind: ['DAILY_ATTEMPTS', 'WEEKLY_ATTEMPTS', 'CHAPTER_ACCURACY'],
  indexability: ['AUTO', 'NOINDEX'],
  ingestion_status: ['IMPORTED', 'CLASSIFIED', 'SOLVED', 'CHECKED', 'NEEDS_ATTENTION'],
  job_event_level: ['DEBUG', 'INFO', 'WARN', 'ERROR'],
  job_kind: ['PROCESS_DOCUMENT', 'PARSE_ANSWER_KEY', 'AI_CLASSIFY', 'AI_SOLVE', 'AI_VERIFY', 'AI_SEO'],
  job_status: ['QUEUED', 'RUNNING', 'SUCCEEDED', 'DEAD', 'CANCELLED'],
  marking_scheme: ['STANDARD', 'PARTIAL_MULTI'],
  practice_mode: ['SUBJECT', 'CHAPTER', 'TOPIC', 'MIXED', 'PYQ_PAPER', 'MISTAKES', 'BOOKMARKS'],
  publication_status: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
  question_origin: ['PYQ', 'AI_GENERATED', 'EDITORIAL'],
  question_type: ['SINGLE_MCQ', 'MULTI_MCQ', 'NUMERICAL'],
  review_action: ['APPROVE', 'REJECT_SOLUTION', 'REJECT_QUESTION', 'EDIT_CONTENT', 'EDIT_SOLUTION', 'PUBLISH', 'UNPUBLISH', 'ARCHIVE', 'RESTORE', 'MARK_DISPUTED', 'RESOLVE_DISPUTE', 'SET_INDEXABILITY', 'REQUEST_REVERIFY'],
  session_status: ['ACTIVE', 'COMPLETED', 'ABANDONED'],
  solution_provenance: ['AI_GENERATED', 'AI_HUMAN_EDITED', 'HUMAN_AUTHORED', 'OFFICIAL'],
  solution_review_status: ['PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED'],
  source_document_kind: ['QUESTION_PAPER', 'ANSWER_KEY', 'OTHER'],
  source_kind: ['OFFICIAL_EXAM_BODY', 'LICENSED_PUBLISHER', 'EDITORIAL_TEAM', 'AI_GENERATION'],
  source_question_status: ['EXTRACTED', 'NORMALIZED', 'DUPLICATE', 'PROMOTED', 'REJECTED'],
  storage_bucket: ['SOURCE_DOCS', 'PUBLIC_ASSETS', 'USER_UPLOADS'],
  upload_purpose: ['DOUBT_ATTACHMENT'],
  upload_status: ['CONFIRMED', 'REJECTED', 'DELETED'],
  verification_outcome: ['PASSED', 'NEEDS_REVIEW', 'FAILED'],
  verification_status: ['PENDING', 'AUTOMATED_CHECKS_PASSED', 'OFFICIAL_KEY_MATCHED', 'HUMAN_REVIEW_REQUIRED', 'HUMAN_VERIFIED', 'DISPUTED'],
} as const;
