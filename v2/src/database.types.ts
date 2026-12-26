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
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          company_id: string
          created_at: string
          entity_id: string | null
          entity_table: string
          id: number
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          company_id: string
          created_at?: string
          entity_id?: string | null
          entity_table: string
          id?: never
          summary?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          company_id?: string
          created_at?: string
          entity_id?: string | null
          entity_table?: string
          id?: never
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      adjustments: {
        Row: {
          adjusted_amount: number
          base_index: number | null
          company_id: string
          contract_id: string | null
          created_at: string
          current_index: number | null
          id: string
          index_period: string
          notes: string | null
          progress_bill_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjusted_amount?: number
          base_index?: number | null
          company_id: string
          contract_id?: string | null
          created_at?: string
          current_index?: number | null
          id?: string
          index_period: string
          notes?: string | null
          progress_bill_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          adjusted_amount?: number
          base_index?: number | null
          company_id?: string
          contract_id?: string | null
          created_at?: string
          current_index?: number | null
          id?: string
          index_period?: string
          notes?: string | null
          progress_bill_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "adjustments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adjustments_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "adjustments_progress_bill_id_company_id_fkey"
            columns: ["progress_bill_id", "company_id"]
            isOneToOne: false
            referencedRelation: "progress_bills"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      app_profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          is_active: boolean
          is_admin: boolean
          job_title: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          is_active?: boolean
          is_admin?: boolean
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_active?: boolean
          is_admin?: boolean
          job_title?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          setting_key: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      claims: {
        Row: {
          approved_amount: number
          approved_days: number
          cause: string | null
          claim_no: string | null
          company_id: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string | null
          id: string
          project_id: string | null
          requested_amount: number
          requested_days: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_amount?: number
          approved_days?: number
          cause?: string | null
          claim_no?: string | null
          company_id: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string | null
          id?: string
          project_id?: string | null
          requested_amount?: number
          requested_days?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_amount?: number
          approved_days?: number
          cause?: string | null
          claim_no?: string | null
          company_id?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string | null
          id?: string
          project_id?: string | null
          requested_amount?: number
          requested_days?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claims_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "claims_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string | null
          created_at: string
          created_by: string
          economic_code: string | null
          email: string | null
          id: string
          legal_name: string | null
          logo_path: string | null
          name: string
          national_id: string | null
          phone: string | null
          registration_no: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string
          economic_code?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          logo_path?: string | null
          name: string
          national_id?: string | null
          phone?: string | null
          registration_no?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string
          economic_code?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          logo_path?: string | null
          name?: string
          national_id?: string | null
          phone?: string | null
          registration_no?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      company_employees: {
        Row: {
          created_at: string
          employee_no: string | null
          employment_status: string
          full_name: string
          hire_date: string | null
          id: string
          job_title: string | null
          phone: string | null
          project_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_no?: string | null
          employment_status?: string
          full_name: string
          hire_date?: string | null
          id?: string
          job_title?: string | null
          phone?: string | null
          project_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_no?: string | null
          employment_status?: string
          full_name?: string
          hire_date?: string | null
          id?: string
          job_title?: string | null
          phone?: string | null
          project_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_employees_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      company_memberships: {
        Row: {
          company_id: string
          id: string
          is_active: boolean
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          id?: string
          is_active?: boolean
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          company_id?: string
          id?: string
          is_active?: boolean
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_projects: {
        Row: {
          client_name: string | null
          code: string | null
          contract_amount: number
          created_at: string
          end_date: string | null
          id: string
          name: string
          notes: string | null
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_name?: string | null
          code?: string | null
          contract_amount?: number
          created_at?: string
          end_date?: string | null
          id?: string
          name: string
          notes?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_name?: string | null
          code?: string | null
          contract_amount?: number
          created_at?: string
          end_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_role_permissions: {
        Row: {
          can_create: boolean
          can_delete: boolean
          can_update: boolean
          can_view: boolean
          company_id: string
          created_at: string
          id: string
          module_key: string
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_create?: boolean
          can_delete?: boolean
          can_update?: boolean
          can_view?: boolean
          company_id: string
          created_at?: string
          id?: string
          module_key: string
          role: string
          updated_at?: string
        }
        Update: {
          can_create?: boolean
          can_delete?: boolean
          can_update?: boolean
          can_view?: boolean
          company_id?: string
          created_at?: string
          id?: string
          module_key?: string
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_role_permissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_items: {
        Row: {
          amount: number | null
          company_id: string
          contract_id: string
          created_at: string
          description: string
          id: string
          item_no: string | null
          notes: string | null
          quantity: number
          unit: string | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: never
          company_id: string
          contract_id: string
          created_at?: string
          description: string
          id?: string
          item_no?: string | null
          notes?: string | null
          quantity?: number
          unit?: string | null
          unit_price?: number
          updated_at?: string
        }
        Update: {
          amount?: never
          company_id?: string
          contract_id?: string
          created_at?: string
          description?: string
          id?: string
          item_no?: string | null
          notes?: string | null
          quantity?: number
          unit?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      contracts: {
        Row: {
          company_id: string
          contract_amount: number
          contract_kind: string
          contract_no: string | null
          counterparty_entity_id: string | null
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          end_date: string | null
          id: string
          parent_contract_id: string | null
          project_id: string | null
          sign_date: string | null
          start_date: string | null
          status: string
          tender_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contract_amount?: number
          contract_kind?: string
          contract_no?: string | null
          counterparty_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          end_date?: string | null
          id?: string
          parent_contract_id?: string | null
          project_id?: string | null
          sign_date?: string | null
          start_date?: string | null
          status?: string
          tender_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          contract_amount?: number
          contract_kind?: string
          contract_no?: string | null
          counterparty_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          end_date?: string | null
          id?: string
          parent_contract_id?: string | null
          project_id?: string | null
          sign_date?: string | null
          start_date?: string | null
          status?: string
          tender_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_counterparty_fk"
            columns: ["counterparty_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "contracts_parent_fk"
            columns: ["parent_contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "contracts_project_fk"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "contracts_tender_fk"
            columns: ["tender_id", "company_id"]
            isOneToOne: false
            referencedRelation: "tenders"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      correspondence: {
        Row: {
          attachment_path: string | null
          body: string | null
          company_id: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          direction: string
          id: string
          letter_date: string
          letter_no: string | null
          project_id: string | null
          receiver_entity_id: string | null
          response_due: string | null
          sender_entity_id: string | null
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          body?: string | null
          company_id: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          direction: string
          id?: string
          letter_date?: string
          letter_no?: string | null
          project_id?: string | null
          receiver_entity_id?: string | null
          response_due?: string | null
          sender_entity_id?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          attachment_path?: string | null
          body?: string | null
          company_id?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          id?: string
          letter_date?: string
          letter_no?: string | null
          project_id?: string | null
          receiver_entity_id?: string | null
          response_due?: string | null
          sender_entity_id?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "correspondence_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correspondence_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "correspondence_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "correspondence_receiver_entity_id_company_id_fkey"
            columns: ["receiver_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "correspondence_sender_entity_id_company_id_fkey"
            columns: ["sender_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      employees: {
        Row: {
          company_id: string
          created_at: string
          department: string | null
          employee_no: string | null
          employment_status: string
          entity_id: string
          hire_date: string | null
          id: string
          job_title: string | null
          notes: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          department?: string | null
          employee_no?: string | null
          employment_status?: string
          entity_id: string
          hire_date?: string | null
          id?: string
          job_title?: string | null
          notes?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          department?: string | null
          employee_no?: string | null
          employment_status?: string
          entity_id?: string
          hire_date?: string | null
          id?: string
          job_title?: string | null
          notes?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_entity_fk"
            columns: ["entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      entities: {
        Row: {
          authorized_signatories: Json
          address: string | null
          company_id: string
          created_at: string
          created_by: string | null
          display_name: string
          economic_code: string | null
          email: string | null
          entity_type: string
          first_name: string | null
          id: string
          last_name: string | null
          mobile: string | null
          national_id: string | null
          notes: string | null
          phone: string | null
          registration_no: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authorized_signatories?: Json
          authorized_signatories?: Json
          address?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          display_name: string
          economic_code?: string | null
          email?: string | null
          entity_type: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          mobile?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          display_name?: string
          economic_code?: string | null
          email?: string | null
          entity_type?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          mobile?: string | null
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          registration_no?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "entities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_entries: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          entry_date: string
          entry_type: string
          id: string
          notes: string | null
          project_id: string | null
          reference_no: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          entry_date?: string
          entry_type: string
          id?: string
          notes?: string | null
          project_id?: string | null
          reference_no?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          entry_date?: string
          entry_type?: string
          id?: string
          notes?: string | null
          project_id?: string | null
          reference_no?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      handover_events: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          event_date: string | null
          event_type: string
          id: string
          outstanding_items: number
          project_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          description?: string | null
          event_date?: string | null
          event_type: string
          id?: string
          outstanding_items?: number
          project_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          event_date?: string | null
          event_type?: string
          id?: string
          outstanding_items?: number
          project_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "handover_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handover_events_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      module_catalog: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          module: string
          name: string
          node_type: string
          parent_id: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          module: string
          name: string
          node_type: string
          parent_id?: string | null
          sort_order?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          module?: string
          name?: string
          node_type?: string
          parent_id?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "module_catalog_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "module_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      module_records: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          details: NonNullable<Json>
          id: string
          module: string
          project_name: string | null
          reference_no: string | null
          responsible: string | null
          status: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          details?: NonNullable<Json>
          id?: string
          module: string
          project_name?: string | null
          reference_no?: string | null
          responsible?: string | null
          status?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          details?: NonNullable<Json>
          id?: string
          module?: string
          project_name?: string | null
          reference_no?: string | null
          responsible?: string | null
          status?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      payroll_entries: {
        Row: {
          base_amount: number
          bonuses: number
          created_at: string
          deductions: number
          employee_id: string
          id: string
          notes: string | null
          overtime_amount: number
          period_month: number
          period_year: number
          project_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_amount?: number
          bonuses?: number
          created_at?: string
          deductions?: number
          employee_id: string
          id?: string
          notes?: string | null
          overtime_amount?: number
          period_month: number
          period_year: number
          project_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          base_amount?: number
          bonuses?: number
          created_at?: string
          deductions?: number
          employee_id?: string
          id?: string
          notes?: string | null
          overtime_amount?: number
          period_month?: number
          period_year?: number
          project_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payroll_entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "company_employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "company_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_bill_items: {
        Row: {
          amount: number | null
          company_id: string
          contract_item_id: string | null
          created_at: string
          description: string
          id: string
          progress_bill_id: string
          quantity: number
          unit: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount?: never
          company_id: string
          contract_item_id?: string | null
          created_at?: string
          description: string
          id?: string
          progress_bill_id: string
          quantity?: number
          unit?: string | null
          unit_price?: number
        }
        Update: {
          amount?: never
          company_id?: string
          contract_item_id?: string | null
          created_at?: string
          description?: string
          id?: string
          progress_bill_id?: string
          quantity?: number
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "progress_bill_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_bill_items_contract_item_id_company_id_fkey"
            columns: ["contract_item_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "progress_bill_items_progress_bill_id_company_id_fkey"
            columns: ["progress_bill_id", "company_id"]
            isOneToOne: false
            referencedRelation: "progress_bills"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      progress_bills: {
        Row: {
          approval_date: string | null
          bill_no: string | null
          bill_type: string
          company_id: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          deductions: number
          gross_amount: number
          id: string
          net_amount: number | null
          notes: string | null
          period_end: string | null
          period_start: string | null
          project_id: string | null
          status: string
          submission_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_date?: string | null
          bill_no?: string | null
          bill_type?: string
          company_id: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          deductions?: number
          gross_amount?: number
          id?: string
          net_amount?: never
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          project_id?: string | null
          status?: string
          submission_date?: string | null
          updated_at?: string
        }
        Update: {
          approval_date?: string | null
          bill_no?: string | null
          bill_type?: string
          company_id?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          deductions?: number
          gross_amount?: number
          id?: string
          net_amount?: never
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          project_id?: string | null
          status?: string
          submission_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_bills_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "progress_bills_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "progress_bills_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      project_cost_entries: {
        Row: {
          amount: number
          company_id: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          entry_date: string
          entry_type: string
          id: string
          notes: string | null
          project_id: string | null
          reference_no: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          company_id: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          entry_type: string
          id?: string
          notes?: string | null
          project_id?: string | null
          reference_no?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number
          company_id?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          entry_date?: string
          entry_type?: string
          id?: string
          notes?: string | null
          project_id?: string | null
          reference_no?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_cost_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_cost_entries_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "project_cost_entries_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      project_documents: {
        Row: {
          company_id: string
          contract_id: string | null
          created_at: string
          description: string | null
          discipline: string | null
          document_date: string | null
          document_no: string | null
          document_type: string
          id: string
          project_id: string | null
          revision: string | null
          status: string
          storage_path: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contract_id?: string | null
          created_at?: string
          description?: string | null
          discipline?: string | null
          document_date?: string | null
          document_no?: string | null
          document_type?: string
          id?: string
          project_id?: string | null
          revision?: string | null
          status?: string
          storage_path?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          contract_id?: string | null
          created_at?: string
          description?: string | null
          discipline?: string | null
          document_date?: string | null
          document_no?: string | null
          document_type?: string
          id?: string
          project_id?: string | null
          revision?: string | null
          status?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_documents_contract_fk"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "project_documents_project_fk"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      project_members: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          project_id: string
          project_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          project_id: string
          project_role?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          project_id?: string
          project_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          actual_finish: string | null
          actual_start: string | null
          baseline_finish: string | null
          baseline_start: string | null
          company_id: string
          created_at: string
          id: string
          notes: string | null
          parent_task_id: string | null
          progress_percent: number
          project_id: string
          responsible: string | null
          status: string
          task_code: string | null
          title: string
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          actual_finish?: string | null
          actual_start?: string | null
          baseline_finish?: string | null
          baseline_start?: string | null
          company_id: string
          created_at?: string
          id?: string
          notes?: string | null
          parent_task_id?: string | null
          progress_percent?: number
          project_id: string
          responsible?: string | null
          status?: string
          task_code?: string | null
          title: string
          updated_at?: string
          weight?: number
        }
        Update: {
          actual_finish?: string | null
          actual_start?: string | null
          baseline_finish?: string | null
          baseline_start?: string | null
          company_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          parent_task_id?: string | null
          progress_percent?: number
          project_id?: string
          responsible?: string | null
          status?: string
          task_code?: string | null
          title?: string
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_parent_task_id_company_id_fkey"
            columns: ["parent_task_id", "company_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "project_tasks_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      projects: {
        Row: {
          actual_end_date: string | null
          code: string | null
          company_id: string
          consultant_entity_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          employer_entity_id: string | null
          execution_location: string | null
          id: string
          name: string
          planned_end_date: string | null
          project_manager_id: string | null
          project_type: string
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_end_date?: string | null
          code?: string | null
          company_id: string
          consultant_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          employer_entity_id?: string | null
          execution_location?: string | null
          id?: string
          name: string
          planned_end_date?: string | null
          project_manager_id?: string | null
          project_type?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          actual_end_date?: string | null
          code?: string | null
          company_id?: string
          consultant_entity_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          employer_entity_id?: string | null
          execution_location?: string | null
          id?: string
          name?: string
          planned_end_date?: string | null
          project_manager_id?: string | null
          project_type?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_consultant_entity_fk"
            columns: ["consultant_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "projects_employer_entity_fk"
            columns: ["employer_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      quality_records: {
        Row: {
          company_id: string
          created_at: string
          description: string | null
          document_id: string | null
          id: string
          inspected_at: string
          inspection_type: string | null
          inspector: string | null
          nonconformity_no: string | null
          project_id: string | null
          record_no: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          description?: string | null
          document_id?: string | null
          id?: string
          inspected_at?: string
          inspection_type?: string | null
          inspector?: string | null
          nonconformity_no?: string | null
          project_id?: string | null
          record_no?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string | null
          document_id?: string | null
          id?: string
          inspected_at?: string
          inspection_type?: string | null
          inspector?: string | null
          nonconformity_no?: string | null
          project_id?: string | null
          record_no?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quality_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_records_document_id_company_id_fkey"
            columns: ["document_id", "company_id"]
            isOneToOne: false
            referencedRelation: "project_documents"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "quality_records_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      technical_reviews: {
        Row: {
          comments: string | null
          company_id: string
          contract_id: string | null
          created_at: string
          decision_date: string | null
          document_id: string | null
          id: string
          project_id: string | null
          reference_no: string | null
          responsible: string | null
          review_status: string
          review_type: string
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comments?: string | null
          company_id: string
          contract_id?: string | null
          created_at?: string
          decision_date?: string | null
          document_id?: string | null
          id?: string
          project_id?: string | null
          reference_no?: string | null
          responsible?: string | null
          review_status?: string
          review_type?: string
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          comments?: string | null
          company_id?: string
          contract_id?: string | null
          created_at?: string
          decision_date?: string | null
          document_id?: string | null
          id?: string
          project_id?: string | null
          reference_no?: string | null
          responsible?: string | null
          review_status?: string
          review_type?: string
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "technical_reviews_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technical_reviews_contract_id_company_id_fkey"
            columns: ["contract_id", "company_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "technical_reviews_document_id_company_id_fkey"
            columns: ["document_id", "company_id"]
            isOneToOne: false
            referencedRelation: "project_documents"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "technical_reviews_project_id_company_id_fkey"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
      tenders: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          employer_entity_id: string | null
          estimated_amount: number
          id: string
          notes: string | null
          project_id: string | null
          status: string
          submission_deadline: string | null
          tender_no: string | null
          tender_type: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          employer_entity_id?: string | null
          estimated_amount?: number
          id?: string
          notes?: string | null
          project_id?: string | null
          status?: string
          submission_deadline?: string | null
          tender_no?: string | null
          tender_type?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          employer_entity_id?: string | null
          estimated_amount?: number
          id?: string
          notes?: string | null
          project_id?: string | null
          status?: string
          submission_deadline?: string | null
          tender_no?: string | null
          tender_type?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenders_employer_entity_fk"
            columns: ["employer_entity_id", "company_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "tenders_project_fk"
            columns: ["project_id", "company_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "company_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_company_with_owner: {
        Args: { company_name: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
