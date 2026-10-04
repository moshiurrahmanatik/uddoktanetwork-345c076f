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
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      applications: {
        Row: {
          app_type: string
          applicant_name: string
          applicant_nid: string | null
          applicant_phone: string | null
          created_at: string
          custom_type: string | null
          customer_fee: number
          customer_id: string | null
          expected_date: string | null
          govt_fee: number
          id: string
          notes: string | null
          paid: boolean
          status: string
          tracking_no: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          app_type: string
          applicant_name: string
          applicant_nid?: string | null
          applicant_phone?: string | null
          created_at?: string
          custom_type?: string | null
          customer_fee?: number
          customer_id?: string | null
          expected_date?: string | null
          govt_fee?: number
          id?: string
          notes?: string | null
          paid?: boolean
          status?: string
          tracking_no?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          app_type?: string
          applicant_name?: string
          applicant_nid?: string | null
          applicant_phone?: string | null
          created_at?: string
          custom_type?: string | null
          customer_fee?: number
          customer_id?: string | null
          expected_date?: string | null
          govt_fee?: number
          id?: string
          notes?: string | null
          paid?: boolean
          status?: string
          tracking_no?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          diff: Json | null
          id: string
          owner_id: string
          record_id: string | null
          summary: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          id?: string
          owner_id: string
          record_id?: string | null
          summary?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          diff?: Json | null
          id?: string
          owner_id?: string
          record_id?: string | null
          summary?: string | null
          table_name?: string
        }
        Relationships: []
      }
      birth_records: {
        Row: {
          address: string | null
          brn: string | null
          certificate_date: string | null
          created_at: string
          date_of_birth: string | null
          father_name: string | null
          gender: string | null
          id: string
          mother_name: string | null
          name: string | null
          registration_date: string | null
          serial: number | null
          sheet_name: string | null
          source_file: string | null
          upload_id: string
          user_id: string
          ward: string | null
        }
        Insert: {
          address?: string | null
          brn?: string | null
          certificate_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          name?: string | null
          registration_date?: string | null
          serial?: number | null
          sheet_name?: string | null
          source_file?: string | null
          upload_id: string
          user_id: string
          ward?: string | null
        }
        Update: {
          address?: string | null
          brn?: string | null
          certificate_date?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          name?: string | null
          registration_date?: string | null
          serial?: number | null
          sheet_name?: string | null
          source_file?: string | null
          upload_id?: string
          user_id?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "birth_records_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_list_members: {
        Row: {
          address: string | null
          created_at: string
          date_of_birth: string | null
          extra: Json
          id: string
          list_id: string
          mobile: string | null
          name: string
          nid: string | null
          notes: string | null
          parent_name: string | null
          photo_url: string | null
          serial_no: number | null
          source: string | null
          updated_at: string
          user_id: string
          ward: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          extra?: Json
          id?: string
          list_id: string
          mobile?: string | null
          name: string
          nid?: string | null
          notes?: string | null
          parent_name?: string | null
          photo_url?: string | null
          serial_no?: number | null
          source?: string | null
          updated_at?: string
          user_id: string
          ward?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          extra?: Json
          id?: string
          list_id?: string
          mobile?: string | null
          name?: string
          nid?: string | null
          notes?: string | null
          parent_name?: string | null
          photo_url?: string | null
          serial_no?: number | null
          source?: string | null
          updated_at?: string
          user_id?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "custom_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_lists: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          extra_fields: Json
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          extra_fields?: Json
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          extra_fields?: Json
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          active: boolean
          area: string | null
          birth_reg: string | null
          created_at: string
          father_name: string | null
          id: string
          name: string
          nid: string | null
          notes: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          area?: string | null
          birth_reg?: string | null
          created_at?: string
          father_name?: string | null
          id?: string
          name: string
          nid?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          area?: string | null
          birth_reg?: string | null
          created_at?: string
          father_name?: string | null
          id?: string
          name?: string
          nid?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      doc_favorites: {
        Row: {
          created_at: string
          id: string
          template_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          template_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "doc_favorites_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "doc_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_filled: {
        Row: {
          created_at: string
          id: string
          template_id: string | null
          title: string
          user_id: string
          values: Json
        }
        Insert: {
          created_at?: string
          id?: string
          template_id?: string | null
          title: string
          user_id: string
          values?: Json
        }
        Update: {
          created_at?: string
          id?: string
          template_id?: string | null
          title?: string
          user_id?: string
          values?: Json
        }
        Relationships: [
          {
            foreignKeyName: "doc_filled_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "doc_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_templates: {
        Row: {
          category: string
          content: string
          created_at: string
          description: string | null
          fields: Json
          id: string
          is_free: boolean
          language: string
          name: string
          tags: string[]
        }
        Insert: {
          category?: string
          content: string
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          is_free?: boolean
          language?: string
          name: string
          tags?: string[]
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          description?: string | null
          fields?: Json
          id?: string
          is_free?: boolean
          language?: string
          name?: string
          tags?: string[]
        }
        Relationships: []
      }
      feedback: {
        Row: {
          admin_notes: string | null
          category: string
          created_at: string
          email: string | null
          id: string
          message: string
          page_url: string | null
          status: string
          subject: string
          updated_at: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          admin_notes?: string | null
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message: string
          page_url?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          page_url?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      gov_services: {
        Row: {
          active: boolean
          category_color: string
          category_icon: string
          category_id: string
          category_title: string
          created_at: string
          description: string | null
          id: string
          name: string
          sort_order: number
          tags: string[]
          updated_at: string
          url: string
        }
        Insert: {
          active?: boolean
          category_color?: string
          category_icon?: string
          category_id: string
          category_title: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          category_color?: string
          category_icon?: string
          category_id?: string
          category_title?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          sort_order?: number
          tags?: string[]
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          application_id: string | null
          created_at: string
          customer_fee: number
          customer_name: string | null
          customer_phone: string | null
          due_amount: number
          entry_date: string
          expense_amount: number
          govt_fee: number
          id: string
          kind: string
          label: string
          notes: string | null
          paid: boolean
          quantity: number
          updated_at: string
          user_id: string
          verification_status: string
        }
        Insert: {
          application_id?: string | null
          created_at?: string
          customer_fee?: number
          customer_name?: string | null
          customer_phone?: string | null
          due_amount?: number
          entry_date?: string
          expense_amount?: number
          govt_fee?: number
          id?: string
          kind: string
          label: string
          notes?: string | null
          paid?: boolean
          quantity?: number
          updated_at?: string
          user_id: string
          verification_status?: string
        }
        Update: {
          application_id?: string | null
          created_at?: string
          customer_fee?: number
          customer_name?: string | null
          customer_phone?: string | null
          due_amount?: number
          entry_date?: string
          expense_amount?: number
          govt_fee?: number
          id?: string
          kind?: string
          label?: string
          notes?: string | null
          paid?: boolean
          quantity?: number
          updated_at?: string
          user_id?: string
          verification_status?: string
        }
        Relationships: []
      }
      my_files: {
        Row: {
          bucket: string
          category: string
          created_at: string
          html: string | null
          id: string
          storage_path: string | null
          title: string
          user_id: string
        }
        Insert: {
          bucket?: string
          category: string
          created_at?: string
          html?: string | null
          id?: string
          storage_path?: string | null
          title: string
          user_id?: string
        }
        Update: {
          bucket?: string
          category?: string
          created_at?: string
          html?: string | null
          id?: string
          storage_path?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      nid_scans: {
        Row: {
          address: string | null
          created_at: string
          date_of_birth: string | null
          id: string
          name: string | null
          nid: string | null
          parent_name: string | null
          raw: Json | null
          source: string | null
          user_id: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          id?: string
          name?: string | null
          nid?: string | null
          parent_name?: string | null
          raw?: Json | null
          source?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          date_of_birth?: string | null
          id?: string
          name?: string | null
          nid?: string | null
          parent_name?: string | null
          raw?: Json | null
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      photo_edits: {
        Row: {
          created_at: string
          id: string
          image_url: string
          label: string | null
          size_label: string | null
          storage_path: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          label?: string | null
          size_label?: string | null
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          label?: string | null
          size_label?: string | null
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      print_templates: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          downloads: number
          id: string
          image_url: string
          layers: Json
          price: number
          storage_path: string | null
          title: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          downloads?: number
          id?: string
          image_url: string
          layers?: Json
          price?: number
          storage_path?: string | null
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          downloads?: number
          id?: string
          image_url?: string
          layers?: Json
          price?: number
          storage_path?: string | null
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: string
          address: string | null
          created_at: string
          district: string | null
          division: string | null
          email: string | null
          full_name: string | null
          id: string
          notes: string | null
          office_type: string | null
          org_address: string | null
          org_district: string | null
          org_division: string | null
          org_name: string | null
          org_union: string | null
          org_upazila: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_screenshot_url: string | null
          phone: string | null
          profile_completed_at: string | null
          referral_code: string | null
          referred_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["account_status"]
          storage_limit_mb: number | null
          submitted_at: string | null
          union_name: string | null
          upazila: string | null
          updated_at: string
          user_id: string
          village: string | null
        }
        Insert: {
          account_type?: string
          address?: string | null
          created_at?: string
          district?: string | null
          division?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          notes?: string | null
          office_type?: string | null
          org_address?: string | null
          org_district?: string | null
          org_division?: string | null
          org_name?: string | null
          org_union?: string | null
          org_upazila?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_screenshot_url?: string | null
          phone?: string | null
          profile_completed_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          storage_limit_mb?: number | null
          submitted_at?: string | null
          union_name?: string | null
          upazila?: string | null
          updated_at?: string
          user_id: string
          village?: string | null
        }
        Update: {
          account_type?: string
          address?: string | null
          created_at?: string
          district?: string | null
          division?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          notes?: string | null
          office_type?: string | null
          org_address?: string | null
          org_district?: string | null
          org_division?: string | null
          org_name?: string | null
          org_union?: string | null
          org_upazila?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_screenshot_url?: string | null
          phone?: string | null
          profile_completed_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          storage_limit_mb?: number | null
          submitted_at?: string | null
          union_name?: string | null
          upazila?: string | null
          updated_at?: string
          user_id?: string
          village?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recharge_requests: {
        Row: {
          admin_notes: string | null
          amount: number
          created_at: string
          id: string
          method: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          screenshot_url: string | null
          sender_msisdn: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          created_at?: string
          id?: string
          method?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_url?: string | null
          sender_msisdn?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          created_at?: string
          id?: string
          method?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_url?: string | null
          sender_msisdn?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          bonus_amount: number | null
          code: string | null
          created_at: string
          first_recharge_id: string | null
          id: string
          paid_at: string | null
          referee_id: string
          referrer_id: string
          status: string
        }
        Insert: {
          bonus_amount?: number | null
          code?: string | null
          created_at?: string
          first_recharge_id?: string | null
          id?: string
          paid_at?: string | null
          referee_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          bonus_amount?: number | null
          code?: string | null
          created_at?: string
          first_recharge_id?: string | null
          id?: string
          paid_at?: string | null
          referee_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      scheduled_notifications: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          link: string | null
          scheduled_at: string
          sent_at: string | null
          sent_count: number | null
          status: string
          target: string
          target_user_id: string | null
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          link?: string | null
          scheduled_at: string
          sent_at?: string | null
          sent_count?: number | null
          status?: string
          target?: string
          target_user_id?: string | null
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          link?: string | null
          scheduled_at?: string
          sent_at?: string | null
          sent_count?: number | null
          status?: string
          target?: string
          target_user_id?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      shop_consumable_txns: {
        Row: {
          consumable_id: string
          created_at: string
          id: string
          notes: string | null
          quantity: number
          reference_sale_id: string | null
          total_cost: number
          txn_date: string
          txn_type: string
          unit_cost: number
          user_id: string
        }
        Insert: {
          consumable_id: string
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number
          reference_sale_id?: string | null
          total_cost?: number
          txn_date?: string
          txn_type?: string
          unit_cost?: number
          user_id: string
        }
        Update: {
          consumable_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          quantity?: number
          reference_sale_id?: string | null
          total_cost?: number
          txn_date?: string
          txn_type?: string
          unit_cost?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_consumable_txns_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "shop_consumables"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_consumables: {
        Row: {
          created_at: string
          current_stock: number
          id: string
          name: string
          notes: string | null
          output_per_unit: number
          output_unit: string | null
          reorder_level: number
          unit: string
          unit_cost: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_stock?: number
          id?: string
          name: string
          notes?: string | null
          output_per_unit?: number
          output_unit?: string | null
          reorder_level?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_stock?: number
          id?: string
          name?: string
          notes?: string | null
          output_per_unit?: number
          output_unit?: string | null
          reorder_level?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_equipment: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          price: number
          purchase_date: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          price?: number
          purchase_date?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          price?: number
          purchase_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string | null
          expense_date: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          description?: string | null
          expense_date?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string | null
          expense_date?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shop_product_consumables: {
        Row: {
          consumable_id: string
          created_at: string
          id: string
          manual_select: boolean
          product_id: string
          qty_per_unit: number
          user_id: string
        }
        Insert: {
          consumable_id: string
          created_at?: string
          id?: string
          manual_select?: boolean
          product_id: string
          qty_per_unit?: number
          user_id: string
        }
        Update: {
          consumable_id?: string
          created_at?: string
          id?: string
          manual_select?: boolean
          product_id?: string
          qty_per_unit?: number
          user_id?: string
        }
        Relationships: []
      }
      shop_products: {
        Row: {
          active: boolean
          barcode: string | null
          category: string | null
          consumable_id: string | null
          consumable_qty_per_unit: number
          cost_price: number
          created_at: string
          id: string
          kind: string
          min_stock: number
          name: string
          notes: string | null
          sell_price: number
          stock: number
          unit: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          barcode?: string | null
          category?: string | null
          consumable_id?: string | null
          consumable_qty_per_unit?: number
          cost_price?: number
          created_at?: string
          id?: string
          kind?: string
          min_stock?: number
          name: string
          notes?: string | null
          sell_price?: number
          stock?: number
          unit?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          barcode?: string | null
          category?: string | null
          consumable_id?: string | null
          consumable_qty_per_unit?: number
          cost_price?: number
          created_at?: string
          id?: string
          kind?: string
          min_stock?: number
          name?: string
          notes?: string | null
          sell_price?: number
          stock?: number
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_products_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "shop_consumables"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_sale_items: {
        Row: {
          created_at: string
          extra_consumables: Json
          id: string
          line_total: number
          product_id: string | null
          product_name: string
          quantity: number
          sale_id: string
          unit_price: number
          user_id: string
        }
        Insert: {
          created_at?: string
          extra_consumables?: Json
          id?: string
          line_total?: number
          product_id?: string | null
          product_name: string
          quantity?: number
          sale_id: string
          unit_price?: number
          user_id: string
        }
        Update: {
          created_at?: string
          extra_consumables?: Json
          id?: string
          line_total?: number
          product_id?: string | null
          product_name?: string
          quantity?: number
          sale_id?: string
          unit_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "shop_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shop_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "shop_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_sales: {
        Row: {
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          discount: number
          due: number
          id: string
          notes: string | null
          paid: number
          payment_method: string | null
          sale_date: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string
          verification_status: string
        }
        Insert: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number
          due?: number
          id?: string
          notes?: string | null
          paid?: number
          payment_method?: string | null
          sale_date?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id: string
          verification_status?: string
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number
          due?: number
          id?: string
          notes?: string | null
          paid?: number
          payment_method?: string | null
          sale_date?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
          verification_status?: string
        }
        Relationships: []
      }
      shop_suppliers: {
        Row: {
          address: string | null
          created_at: string
          due_amount: number
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          due_amount?: number
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          due_amount?: number
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      storage_cleanup_queue: {
        Row: {
          bucket: string
          created_at: string
          error: string | null
          id: string
          path: string
          processed_at: string | null
          source_table: string | null
        }
        Insert: {
          bucket: string
          created_at?: string
          error?: string | null
          id?: string
          path: string
          processed_at?: string | null
          source_table?: string | null
        }
        Update: {
          bucket?: string
          created_at?: string
          error?: string | null
          id?: string
          path?: string
          processed_at?: string | null
          source_table?: string | null
        }
        Relationships: []
      }
      storage_upgrade_requests: {
        Row: {
          admin_notes: string | null
          approved_mb: number | null
          created_at: string
          current_limit_mb: number
          current_used_bytes: number
          id: string
          reason: string | null
          requested_mb: number
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          approved_mb?: number | null
          created_at?: string
          current_limit_mb?: number
          current_used_bytes?: number
          id?: string
          reason?: string | null
          requested_mb: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          approved_mb?: number | null
          created_at?: string
          current_limit_mb?: number
          current_used_bytes?: number
          id?: string
          reason?: string | null
          requested_mb?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tax_records: {
        Row: {
          address: string | null
          created_at: string
          due_amount: number
          father_name: string | null
          holding_no: string | null
          id: string
          mobile: string | null
          nid: string | null
          notes: string | null
          paid_amount: number
          raw: Json | null
          serial_no: number | null
          source_file: string | null
          taxpayer_name: string | null
          total_tax: number
          updated_at: string
          upload_id: string | null
          user_id: string
          verification_status: string
          ward: string | null
          year: string | null
          yearly_dues: Json
          yearly_paid: Json
        }
        Insert: {
          address?: string | null
          created_at?: string
          due_amount?: number
          father_name?: string | null
          holding_no?: string | null
          id?: string
          mobile?: string | null
          nid?: string | null
          notes?: string | null
          paid_amount?: number
          raw?: Json | null
          serial_no?: number | null
          source_file?: string | null
          taxpayer_name?: string | null
          total_tax?: number
          updated_at?: string
          upload_id?: string | null
          user_id: string
          verification_status?: string
          ward?: string | null
          year?: string | null
          yearly_dues?: Json
          yearly_paid?: Json
        }
        Update: {
          address?: string | null
          created_at?: string
          due_amount?: number
          father_name?: string | null
          holding_no?: string | null
          id?: string
          mobile?: string | null
          nid?: string | null
          notes?: string | null
          paid_amount?: number
          raw?: Json | null
          serial_no?: number | null
          source_file?: string | null
          taxpayer_name?: string | null
          total_tax?: number
          updated_at?: string
          upload_id?: string | null
          user_id?: string
          verification_status?: string
          ward?: string | null
          year?: string | null
          yearly_dues?: Json
          yearly_paid?: Json
        }
        Relationships: []
      }
      udc_staff: {
        Row: {
          can_delete: boolean
          can_edit_payments: boolean
          created_at: string
          id: string
          owner_id: string
          role: Database["public"]["Enums"]["staff_role"]
          staff_user_id: string
          updated_at: string
        }
        Insert: {
          can_delete?: boolean
          can_edit_payments?: boolean
          created_at?: string
          id?: string
          owner_id: string
          role?: Database["public"]["Enums"]["staff_role"]
          staff_user_id: string
          updated_at?: string
        }
        Update: {
          can_delete?: boolean
          can_edit_payments?: boolean
          created_at?: string
          id?: string
          owner_id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          staff_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      upload_sessions: {
        Row: {
          created_at: string
          expires_at: string
          file_path: string | null
          file_url: string | null
          id: string
          purpose: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          file_path?: string | null
          file_url?: string | null
          id?: string
          purpose: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          file_path?: string | null
          file_url?: string | null
          id?: string
          purpose?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      uploads: {
        Row: {
          area: string | null
          file_name: string
          id: string
          kind: string
          record_count: number
          uploaded_at: string
          user_id: string
        }
        Insert: {
          area?: string | null
          file_name: string
          id?: string
          kind: string
          record_count?: number
          uploaded_at?: string
          user_id: string
        }
        Update: {
          area?: string | null
          file_name?: string
          id?: string
          kind?: string
          record_count?: number
          uploaded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_storage_usage: {
        Row: {
          file_count: number
          updated_at: string
          used_bytes: number
          user_id: string
        }
        Insert: {
          file_count?: number
          updated_at?: string
          used_bytes?: number
          user_id: string
        }
        Update: {
          file_count?: number
          updated_at?: string
          used_bytes?: number
          user_id?: string
        }
        Relationships: []
      }
      user_wallets: {
        Row: {
          balance: number
          created_at: string
          last_charged_on: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          last_charged_on?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          last_charged_on?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vgf_beneficiaries: {
        Row: {
          created_at: string
          date_of_birth: string | null
          distributed: boolean
          distributed_at: string | null
          id: string
          name: string
          nid: string | null
          parent_name: string | null
          program_id: string
          token_no: number
          updated_at: string
          user_id: string
          village: string | null
          ward: string
        }
        Insert: {
          created_at?: string
          date_of_birth?: string | null
          distributed?: boolean
          distributed_at?: string | null
          id?: string
          name: string
          nid?: string | null
          parent_name?: string | null
          program_id: string
          token_no: number
          updated_at?: string
          user_id: string
          village?: string | null
          ward: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string | null
          distributed?: boolean
          distributed_at?: string | null
          id?: string
          name?: string
          nid?: string | null
          parent_name?: string | null
          program_id?: string
          token_no?: number
          updated_at?: string
          user_id?: string
          village?: string | null
          ward?: string
        }
        Relationships: [
          {
            foreignKeyName: "vgf_beneficiaries_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "vgf_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      vgf_programs: {
        Row: {
          created_at: string
          description: string | null
          fiscal_year: string | null
          id: string
          name: string
          status: string
          updated_at: string
          user_id: string
          ward_limits: Json
        }
        Insert: {
          created_at?: string
          description?: string | null
          fiscal_year?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
          user_id: string
          ward_limits?: Json
        }
        Update: {
          created_at?: string
          description?: string | null
          fiscal_year?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
          user_id?: string
          ward_limits?: Json
        }
        Relationships: []
      }
      voter_records: {
        Row: {
          address: string | null
          area: string | null
          created_at: string
          date_of_birth: string | null
          father_name: string | null
          id: string
          mother_name: string | null
          name: string | null
          nid: string | null
          occupation: string | null
          page_number: number | null
          serial: string | null
          source_file: string | null
          upload_id: string
          user_id: string
        }
        Insert: {
          address?: string | null
          area?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          id?: string
          mother_name?: string | null
          name?: string | null
          nid?: string | null
          occupation?: string | null
          page_number?: number | null
          serial?: string | null
          source_file?: string | null
          upload_id: string
          user_id: string
        }
        Update: {
          address?: string | null
          area?: string | null
          created_at?: string
          date_of_birth?: string | null
          father_name?: string | null
          id?: string
          mother_name?: string | null
          name?: string | null
          nid?: string | null
          occupation?: string | null
          page_number?: number | null
          serial?: string | null
          source_file?: string | null
          upload_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voter_records_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount: number
          balance_after: number | null
          created_at: string
          id: string
          kind: string
          note: string | null
          ref_id: string | null
          user_id: string
        }
        Insert: {
          amount: number
          balance_after?: number | null
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          ref_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          ref_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_broadcast_notification: {
        Args: {
          _body?: string
          _link?: string
          _target?: string
          _title: string
          _type?: string
          _user_id?: string
        }
        Returns: Json
      }
      admin_bucket_summary: { Args: never; Returns: Json }
      admin_cancel_scheduled_notification: {
        Args: { _id: string }
        Returns: Json
      }
      admin_get_overview: { Args: never; Returns: Json }
      admin_get_storage_usage: { Args: never; Returns: Json }
      admin_get_user_summary: { Args: { _user_id: string }; Returns: Json }
      admin_list_all_files: {
        Args: {
          _bucket?: string
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: Json
      }
      admin_schedule_notification: {
        Args: {
          _body?: string
          _link?: string
          _scheduled_at: string
          _target?: string
          _title: string
          _type?: string
          _user_id?: string
        }
        Returns: Json
      }
      approve_recharge: { Args: { _request_id: string }; Returns: Json }
      approve_storage_upgrade: {
        Args: { _approved_mb?: number; _notes?: string; _request_id: string }
        Returns: Json
      }
      auth_email_for_phone: { Args: { p_phone: string }; Returns: string }
      auto_approve_recharge: {
        Args: { _request_id: string; _verification_ref?: string }
        Returns: Json
      }
      backfill_shop_consumable_usage: {
        Args: { p_user_id?: string }
        Returns: {
          created_txns: number
          processed_items: number
        }[]
      }
      charge_ai_photo: { Args: { _note?: string }; Returns: Json }
      charge_daily_fee: { Args: never; Returns: Json }
      check_storage_quota: { Args: { _size_bytes: number }; Returns: Json }
      delete_year_data: {
        Args: { _tables?: string[]; _year: number }
        Returns: Json
      }
      enqueue_storage_cleanup: {
        Args: { _bucket: string; _path: string; _source?: string }
        Returns: undefined
      }
      find_user_for_staff: {
        Args: { p_query: string }
        Returns: {
          email: string
          full_name: string
          phone: string
          user_id: string
        }[]
      }
      gen_referral_code: { Args: never; Returns: string }
      get_admin_alerts_config: { Args: never; Returns: Json }
      get_admin_push_subs: {
        Args: never
        Returns: {
          auth: string
          endpoint: string
          id: string
          p256dh: string
        }[]
      }
      get_data_breakdown: { Args: never; Returns: Json }
      get_data_owner: { Args: { _user_id: string }; Returns: string }
      get_feedback_status: { Args: { p_id: string }; Returns: Json }
      get_my_role: { Args: never; Returns: string }
      get_push_subs_for_target: {
        Args: { _target: string; _user_id?: string }
        Returns: {
          auth: string
          endpoint: string
          id: string
          p256dh: string
        }[]
      }
      get_receipt: { Args: { p_id: string }; Returns: Json }
      get_sale_receipt: { Args: { p_id: string }; Returns: Json }
      get_storage_status: { Args: never; Returns: Json }
      get_tax_receipt: { Args: { p_id: string }; Returns: Json }
      get_upload_session: {
        Args: { p_id: string }
        Returns: {
          expires_at: string
          id: string
          purpose: string
          status: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_upload_session: { Args: { p_id: string }; Returns: boolean }
      is_approved: { Args: { _user_id: string }; Returns: boolean }
      is_profile_complete: { Args: { _user_id: string }; Returns: boolean }
      is_staff_of: {
        Args: { _owner_id: string; _user_id: string }
        Returns: boolean
      }
      notify_user: {
        Args: {
          _body?: string
          _link?: string
          _title: string
          _type?: string
          _user_id: string
        }
        Returns: string
      }
      process_scheduled_notifications: { Args: never; Returns: Json }
      recalc_user_storage: { Args: { _user_id: string }; Returns: undefined }
      reject_recharge: {
        Args: { _notes?: string; _request_id: string }
        Returns: Json
      }
      reject_storage_upgrade: {
        Args: { _notes?: string; _request_id: string }
        Returns: Json
      }
      set_admin_alerts_config: { Args: { _config: Json }; Returns: Json }
      set_verification_status: {
        Args: { p_id: string; p_kind: string; p_status: string }
        Returns: boolean
      }
      staff_can_delete: { Args: { _user_id: string }; Returns: boolean }
      submit_upload_session: {
        Args: { p_file_path: string; p_id: string }
        Returns: boolean
      }
    }
    Enums: {
      account_status: "pending" | "approved" | "rejected" | "banned"
      app_role: "admin" | "user"
      staff_role: "owner" | "assistant"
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
      account_status: ["pending", "approved", "rejected", "banned"],
      app_role: ["admin", "user"],
      staff_role: ["owner", "assistant"],
    },
  },
} as const
