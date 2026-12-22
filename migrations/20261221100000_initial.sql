-- Lead assignments stored by WTG dashboard (Supabase + SendPulse dual-write)
create table lead_assignments (
  contact_id text primary key,
  responsible text,
  stage text,
  name text,
  phone text,
  updated_at timestamp with time zone default current_timestamp
);

-- Índices para buscas frequentes
create index idx_lead_assignments_responsible on lead_assignments(responsible);
create index idx_lead_assignments_stage on lead_assignments(stage);
