-- ClientFlow schema (PostgreSQL / Supabase). Idempotent: safe to run more than once.
create extension if not exists pgcrypto;

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (length(trim(company_name)) > 0),
  contact_person text not null,
  email text not null,
  phone text,
  industry text,
  start_date date,
  expected_completion_date date,
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','completed','on_hold')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists onboarding_projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text,
  status text not null default 'active'
    check (status in ('planning','active','on_hold','completed','cancelled')),
  start_date date,
  expected_completion_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, client_id)
);

create table if not exists onboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  client_id uuid not null,
  title text not null check (length(trim(title)) > 0),
  description text,
  notes text,
  priority text not null default 'medium'
    check (priority in ('low','medium','high','urgent')),
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','completed','blocked')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- composite FK guarantees a task's client always matches its project's client
  foreign key (project_id, client_id) references onboarding_projects(id, client_id) on delete cascade
);

create table if not exists activity_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete set null,
  project_id uuid references onboarding_projects(id) on delete set null,
  task_id uuid references onboarding_tasks(id) on delete set null,
  action text not null,
  description text not null,
  source text not null default 'web' check (source in ('web','mcp')),
  created_at timestamptz not null default now()
);

create index if not exists idx_projects_client on onboarding_projects(client_id);
create index if not exists idx_tasks_project on onboarding_tasks(project_id);
create index if not exists idx_tasks_client on onboarding_tasks(client_id);
create index if not exists idx_tasks_status on onboarding_tasks(status);
create index if not exists idx_activity_created on activity_logs(created_at desc);

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_clients_updated on clients;
create trigger trg_clients_updated before update on clients for each row execute function set_updated_at();
drop trigger if exists trg_projects_updated on onboarding_projects;
create trigger trg_projects_updated before update on onboarding_projects for each row execute function set_updated_at();
drop trigger if exists trg_tasks_updated on onboarding_tasks;
create trigger trg_tasks_updated before update on onboarding_tasks for each row execute function set_updated_at();

-- Lock tables away from Supabase's public anon/authenticated API roles.
-- The app connects server-side as the database owner, which bypasses RLS.
alter table clients enable row level security;
alter table onboarding_projects enable row level security;
alter table onboarding_tasks enable row level security;
alter table activity_logs enable row level security;
