// Gerado do projeto Supabase (elqsgpkdfucidunzfslf) — schema public.
// Regenere com o MCP (generate_typescript_types) após mudanças de schema.

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      lead_assignments: {
        Row: {
          contact_id: string;
          name: string | null;
          phone: string | null;
          responsible: string | null;
          stage: string | null;
          updated_at: string | null;
        };
        Insert: {
          contact_id: string;
          name?: string | null;
          phone?: string | null;
          responsible?: string | null;
          stage?: string | null;
          updated_at?: string | null;
        };
        Update: {
          contact_id?: string;
          name?: string | null;
          phone?: string | null;
          responsible?: string | null;
          stage?: string | null;
          updated_at?: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      lead_notes: {
        Row: {
          id: string;
          contact_id: string;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          contact_id: string;
          body: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          contact_id?: string;
          body?: string;
          created_at?: string;
          updated_at?: string;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};