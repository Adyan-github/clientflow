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

-- =====================================================================
-- v2: multi-tenant accounts, team invites, API keys, OAuth for MCP.
-- Safe to run on a fresh database and on a v1 database (keeps v1 data).
-- =====================================================================

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_legacy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists users_email_lower on users (lower(email));

create table if not exists workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists idx_members_user on workspace_members(user_id);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references users(id) on delete set null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  created_by uuid references users(id) on delete set null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists oauth_clients (
  client_id text primary key,
  client_secret_hash text,
  client_name text,
  redirect_uris text[] not null,
  token_endpoint_auth_method text not null default 'none',
  created_at timestamptz not null default now()
);

create table if not exists oauth_codes (
  code_hash text primary key,
  client_id text not null references oauth_clients(client_id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text,
  resource text,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  access_hash text not null unique,
  refresh_hash text unique,
  client_id text not null references oauth_clients(client_id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  scope text,
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_oauth_tokens_ws on oauth_tokens(workspace_id);

-- Tenant columns on business tables
alter table clients add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table onboarding_projects add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table onboarding_tasks add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table activity_logs add column if not exists workspace_id uuid references workspaces(id) on delete cascade;
alter table activity_logs add column if not exists user_id uuid references users(id) on delete set null;
alter table activity_logs add column if not exists actor text;

-- Move any v1 (pre-accounts) rows into a claimable "legacy" workspace.
do $$
declare w uuid;
begin
  if exists (select 1 from clients where workspace_id is null)
     or exists (select 1 from activity_logs where workspace_id is null) then
    select id into w from workspaces where is_legacy limit 1;
    if w is null then
      insert into workspaces (name, is_legacy) values ('My Workspace', true) returning id into w;
    end if;
    update clients set workspace_id = w where workspace_id is null;
    update onboarding_projects p set workspace_id = c.workspace_id from clients c where p.client_id = c.id and p.workspace_id is null;
    update onboarding_tasks t set workspace_id = p.workspace_id from onboarding_projects p where t.project_id = p.id and t.workspace_id is null;
    update activity_logs set workspace_id = w where workspace_id is null;
  end if;
end $$;

alter table clients alter column workspace_id set not null;
alter table onboarding_projects alter column workspace_id set not null;
alter table onboarding_tasks alter column workspace_id set not null;
alter table activity_logs alter column workspace_id set not null;

-- Composite keys: a project, task or activity can only reference records in its own workspace.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clients_id_ws_key') then
    alter table clients add constraint clients_id_ws_key unique (id, workspace_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_id_ws_key') then
    alter table onboarding_projects add constraint projects_id_ws_key unique (id, workspace_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_client_ws_fkey') then
    alter table onboarding_projects add constraint projects_client_ws_fkey
      foreign key (client_id, workspace_id) references clients(id, workspace_id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_project_ws_fkey') then
    alter table onboarding_tasks add constraint tasks_project_ws_fkey
      foreign key (project_id, workspace_id) references onboarding_projects(id, workspace_id) on delete cascade;
  end if;
end $$;

create index if not exists idx_clients_ws on clients(workspace_id);
create index if not exists idx_projects_ws on onboarding_projects(workspace_id);
create index if not exists idx_tasks_ws on onboarding_tasks(workspace_id);
create index if not exists idx_activity_ws on activity_logs(workspace_id, created_at desc);

drop trigger if exists trg_workspaces_updated on workspaces;
create trigger trg_workspaces_updated before update on workspaces for each row execute function set_updated_at();
drop trigger if exists trg_users_updated on users;
create trigger trg_users_updated before update on users for each row execute function set_updated_at();

alter table workspaces enable row level security;
alter table users enable row level security;
alter table workspace_members enable row level security;
alter table sessions enable row level security;
alter table workspace_invites enable row level security;
alter table api_keys enable row level security;
alter table oauth_clients enable row level security;
alter table oauth_codes enable row level security;
alter table oauth_tokens enable row level security;
