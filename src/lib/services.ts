import "server-only";
import { z } from "zod";
import { sql } from "./db";
import {
  createClientSchema,
  updateClientSchema,
  createProjectSchema,
  updateProjectSchema,
  createTaskSchema,
  updateTaskSchema,
  taskFilterSchema,
  uuid,
  type CreateClientInput,
  type UpdateClientInput,
  type CreateProjectInput,
  type UpdateProjectInput,
  type CreateTaskInput,
  type UpdateTaskInput,
  type TaskFilter,
  type ClientStatus,
  type ProjectStatus,
  type TaskStatus,
  type Priority,
  label,
} from "./validation";

/* ------------------------------------------------------------------ types */

export type Source = "web" | "mcp";

export interface Client {
  id: string;
  company_name: string;
  contact_person: string;
  email: string;
  phone: string | null;
  industry: string | null;
  start_date: string | null;
  expected_completion_date: string | null;
  status: ClientStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Progress {
  total_tasks: number;
  completed_tasks: number;
  open_tasks: number;
  overdue_tasks: number;
  progress_percent: number;
}

export type ClientSummary = Client & Progress & { project_count: number };

export interface Project {
  id: string;
  client_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  start_date: string | null;
  expected_completion_date: string | null;
  created_at: string;
  updated_at: string;
}

export type ProjectSummary = Project & Progress & { company_name: string };

export interface Task {
  id: string;
  project_id: string;
  client_id: string;
  title: string;
  description: string | null;
  notes: string | null;
  priority: Priority;
  status: TaskStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TaskWithContext = Task & { company_name: string; project_name: string; is_overdue: boolean };

export interface Activity {
  id: string;
  client_id: string | null;
  project_id: string | null;
  task_id: string | null;
  action: string;
  description: string;
  source: Source;
  created_at: string;
  company_name: string | null;
}

/* ----------------------------------------------------------------- errors */

export class ServiceError extends Error {
  constructor(
    public code: "NOT_FOUND" | "VALIDATION" | "CONFLICT",
    message: string,
  ) {
    super(message);
  }
}

function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (!r.success) {
    const msg = r.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
    throw new ServiceError("VALIDATION", msg);
  }
  return r.data;
}

function parseId(id: unknown, what: string): string {
  const r = uuid.safeParse(id);
  if (!r.success) throw new ServiceError("VALIDATION", `${what} must be a valid UUID`);
  return r.data;
}

/** Keeps only keys that were explicitly supplied, so updates never touch unspecified fields. */
function defined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** Drops supplied fields whose value equals what is already stored, so logs record real changes only. */
function changed<T extends object>(patch: Partial<T>, existing: object): Partial<T> {
  const cur = existing as Record<string, unknown>;
  return Object.fromEntries(Object.entries(patch).filter(([k, v]) => (cur[k] ?? null) !== (v ?? null))) as Partial<T>;
}

type Tx = ReturnType<typeof sql>;

async function log(
  db: Tx,
  entry: { action: string; description: string; client_id?: string | null; project_id?: string | null; task_id?: string | null },
  source: Source,
) {
  await db`
    insert into activity_logs (action, description, client_id, project_id, task_id, source)
    values (${entry.action}, ${entry.description}, ${entry.client_id ?? null}, ${entry.project_id ?? null}, ${entry.task_id ?? null}, ${source})`;
}

/* SQL fragment computing task progress columns for a set of tasks joined as t. */
const PROGRESS_COLS = `
  count(t.id)::int as total_tasks,
  count(t.id) filter (where t.status = 'completed')::int as completed_tasks,
  count(t.id) filter (where t.status <> 'completed')::int as open_tasks,
  count(t.id) filter (where t.status <> 'completed' and t.due_date < current_date)::int as overdue_tasks,
  coalesce(round(100.0 * count(t.id) filter (where t.status = 'completed') / nullif(count(t.id), 0))::int, 0) as progress_percent`;

/* ---------------------------------------------------------------- clients */

export async function listClients(opts: { status?: ClientStatus; search?: string } = {}): Promise<ClientSummary[]> {
  const db = sql();
  const search = opts.search?.trim() ? `%${opts.search.trim()}%` : null;
  return db.unsafe(
    `select c.*, ${PROGRESS_COLS},
       (select count(*)::int from onboarding_projects p where p.client_id = c.id) as project_count
     from clients c
     left join onboarding_tasks t on t.client_id = c.id
     where ($1::text is null or c.status = $1)
       and ($2::text is null or c.company_name ilike $2 or c.contact_person ilike $2 or c.email ilike $2)
     group by c.id
     order by c.created_at desc`,
    [opts.status ?? null, search],
  ) as unknown as Promise<ClientSummary[]>;
}

export async function getClient(id: string): Promise<Client> {
  const cid = parseId(id, "client_id");
  const [c] = await sql()<Client[]>`select * from clients where id = ${cid}`;
  if (!c) throw new ServiceError("NOT_FOUND", `No client found with id ${cid}`);
  return c;
}

export async function getClientDetails(id: string) {
  const client = await getClient(id);
  const [projects, tasks, activity] = await Promise.all([
    listProjects({ client_id: client.id }),
    listTasks({ client_id: client.id }),
    listActivity({ client_id: client.id, limit: 20 }),
  ]);
  const progress = computeProgress(tasks);
  return { client, progress, projects, tasks, activity };
}

function computeProgress(tasks: Pick<Task, "status" | "due_date">[]): Progress {
  const today = new Date().toISOString().slice(0, 10);
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "completed").length;
  const overdue = tasks.filter((t) => t.status !== "completed" && t.due_date && t.due_date < today).length;
  return {
    total_tasks: total,
    completed_tasks: completed,
    open_tasks: total - completed,
    overdue_tasks: overdue,
    progress_percent: total ? Math.round((100 * completed) / total) : 0,
  };
}

export async function createClient(input: CreateClientInput, source: Source): Promise<Client> {
  const d = parse(createClientSchema, input);
  return sql().begin(async (db) => {
    const [c] = await db<Client[]>`
      insert into clients (company_name, contact_person, email, phone, industry, start_date, expected_completion_date, status, notes)
      values (${d.company_name}, ${d.contact_person}, ${d.email}, ${d.phone ?? null}, ${d.industry ?? null},
              ${d.start_date ?? null}, ${d.expected_completion_date ?? null}, ${d.status ?? "not_started"}, ${d.notes ?? null})
      returning *`;
    await log(db as unknown as Tx, { action: "client_created", description: `Client "${c.company_name}" created`, client_id: c.id }, source);
    return c;
  }) as Promise<Client>;
}

export async function updateClient(id: string, input: UpdateClientInput, source: Source): Promise<Client> {
  const cid = parseId(id, "client_id");
  const supplied = defined(parse(updateClientSchema, input));
  if (Object.keys(supplied).length === 0) throw new ServiceError("VALIDATION", "No fields supplied to update");
  const existing = await getClient(cid);
  const patch = changed(supplied, existing);
  if (Object.keys(patch).length === 0) return existing;
  const start = patch.start_date !== undefined ? patch.start_date : existing.start_date;
  const end = patch.expected_completion_date !== undefined ? patch.expected_completion_date : existing.expected_completion_date;
  if (start && end && end < start) throw new ServiceError("VALIDATION", "Expected completion date cannot be before the start date");
  return sql().begin(async (db) => {
    const [c] = await db<Client[]>`update clients set ${db(patch as Record<string, unknown>, Object.keys(patch))} where id = ${cid} returning *`;
    const fields = Object.keys(patch).map((k) => k.replace(/_/g, " ")).join(", ");
    await log(db as unknown as Tx, { action: "client_updated", description: `Client "${c.company_name}" updated (${fields})`, client_id: c.id }, source);
    return c;
  }) as Promise<Client>;
}

export async function deleteClient(id: string, source: Source): Promise<{ deleted: true; company_name: string }> {
  const c = await getClient(id);
  await sql().begin(async (db) => {
    await db`delete from clients where id = ${c.id}`;
    await log(db as unknown as Tx, { action: "client_deleted", description: `Client "${c.company_name}" and all of its projects and tasks deleted` }, source);
  });
  return { deleted: true, company_name: c.company_name };
}

/* --------------------------------------------------------------- projects */

export async function listProjects(opts: { client_id?: string; status?: ProjectStatus } = {}): Promise<ProjectSummary[]> {
  const cid = opts.client_id ? parseId(opts.client_id, "client_id") : null;
  return sql().unsafe(
    `select p.*, c.company_name, ${PROGRESS_COLS}
     from onboarding_projects p
     join clients c on c.id = p.client_id
     left join onboarding_tasks t on t.project_id = p.id
     where ($1::uuid is null or p.client_id = $1) and ($2::text is null or p.status = $2)
     group by p.id, c.company_name
     order by p.created_at desc`,
    [cid, opts.status ?? null],
  ) as unknown as Promise<ProjectSummary[]>;
}

export async function getProject(id: string): Promise<ProjectSummary> {
  const pid = parseId(id, "project_id");
  const rows = (await sql().unsafe(
    `select p.*, c.company_name, ${PROGRESS_COLS}
     from onboarding_projects p join clients c on c.id = p.client_id
     left join onboarding_tasks t on t.project_id = p.id
     where p.id = $1 group by p.id, c.company_name`,
    [pid],
  )) as unknown as ProjectSummary[];
  if (!rows[0]) throw new ServiceError("NOT_FOUND", `No onboarding project found with id ${pid}`);
  return rows[0];
}

export async function createProject(input: CreateProjectInput, source: Source): Promise<Project> {
  const d = parse(createProjectSchema, input);
  const client = await getClient(d.client_id);
  return sql().begin(async (db) => {
    const [p] = await db<Project[]>`
      insert into onboarding_projects (client_id, name, description, status, start_date, expected_completion_date)
      values (${client.id}, ${d.name}, ${d.description ?? null}, ${d.status ?? "active"},
              ${d.start_date ?? client.start_date ?? null}, ${d.expected_completion_date ?? client.expected_completion_date ?? null})
      returning *`;
    // A client with an onboarding project under way is "in progress".
    if (client.status === "not_started") await db`update clients set status = 'in_progress' where id = ${client.id}`;
    await log(
      db as unknown as Tx,
      { action: "project_created", description: `Onboarding project "${p.name}" created for ${client.company_name}`, client_id: client.id, project_id: p.id },
      source,
    );
    return p;
  }) as Promise<Project>;
}

export async function updateProject(id: string, input: UpdateProjectInput, source: Source): Promise<Project> {
  const pid = parseId(id, "project_id");
  const supplied = defined(parse(updateProjectSchema, input));
  if (Object.keys(supplied).length === 0) throw new ServiceError("VALIDATION", "No fields supplied to update");
  const existing = await getProject(pid);
  const patch = changed(supplied, existing);
  if (Object.keys(patch).length === 0) return existing;
  const start = patch.start_date !== undefined ? patch.start_date : existing.start_date;
  const end = patch.expected_completion_date !== undefined ? patch.expected_completion_date : existing.expected_completion_date;
  if (start && end && end < start) throw new ServiceError("VALIDATION", "Expected completion date cannot be before the start date");
  return sql().begin(async (db) => {
    const [p] = await db<Project[]>`update onboarding_projects set ${db(patch as Record<string, unknown>, Object.keys(patch))} where id = ${pid} returning *`;
    if (patch.status && patch.status !== existing.status) {
      await log(
        db as unknown as Tx,
        {
          action: "project_status_changed",
          description: `Project "${p.name}" (${existing.company_name}) moved from ${label(existing.status)} to ${label(p.status)}`,
          client_id: p.client_id,
          project_id: p.id,
        },
        source,
      );
      await syncClientStatus(db as unknown as Tx, p.client_id);
    } else {
      await log(db as unknown as Tx, { action: "project_updated", description: `Project "${p.name}" updated`, client_id: p.client_id, project_id: p.id }, source);
    }
    return p;
  }) as Promise<Project>;
}

/** When every project for a client is completed, the client's onboarding is completed (and vice versa). */
async function syncClientStatus(db: Tx, clientId: string) {
  const [r] = await db<{ total: number; done: number; active: number }[]>`
    select count(*)::int as total,
           count(*) filter (where status = 'completed')::int as done,
           count(*) filter (where status in ('active','planning'))::int as active
    from onboarding_projects where client_id = ${clientId} and status <> 'cancelled'`;
  if (r.total > 0 && r.done === r.total) await db`update clients set status = 'completed' where id = ${clientId} and status <> 'completed'`;
  else if (r.active > 0) await db`update clients set status = 'in_progress' where id = ${clientId} and status in ('completed','not_started')`;
}

export async function deleteProject(id: string, source: Source) {
  const p = await getProject(id);
  await sql().begin(async (db) => {
    await db`delete from onboarding_projects where id = ${p.id}`;
    await log(db as unknown as Tx, { action: "project_deleted", description: `Project "${p.name}" deleted (${p.company_name})`, client_id: p.client_id }, source);
  });
  return { deleted: true as const, name: p.name };
}

/* ------------------------------------------------------------------ tasks */

export async function listTasks(filter: TaskFilter = {}): Promise<TaskWithContext[]> {
  const f = parse(taskFilterSchema, filter);
  return sql().unsafe(
    `select t.*, c.company_name, p.name as project_name,
       (t.status <> 'completed' and t.due_date < current_date) as is_overdue
     from onboarding_tasks t
     join clients c on c.id = t.client_id
     join onboarding_projects p on p.id = t.project_id
     where ($1::uuid is null or t.client_id = $1)
       and ($2::uuid is null or t.project_id = $2)
       and ($3::text is null or t.status = $3)
       and ($4::text is null or t.priority = $4)
       and ($5::boolean is not true or (t.status <> 'completed' and t.due_date < current_date))
     order by (t.status = 'completed'), t.due_date asc nulls last,
       array_position(array['urgent','high','medium','low'], t.priority), t.created_at`,
    [f.client_id ?? null, f.project_id ?? null, f.status ?? null, f.priority ?? null, f.overdue ?? null],
  ) as unknown as Promise<TaskWithContext[]>;
}

export async function getTask(id: string): Promise<TaskWithContext> {
  const tid = parseId(id, "task_id");
  const rows = (await sql().unsafe(
    `select t.*, c.company_name, p.name as project_name,
       (t.status <> 'completed' and t.due_date < current_date) as is_overdue
     from onboarding_tasks t join clients c on c.id = t.client_id join onboarding_projects p on p.id = t.project_id
     where t.id = $1`,
    [tid],
  )) as unknown as TaskWithContext[];
  if (!rows[0]) throw new ServiceError("NOT_FOUND", `No task found with id ${tid}`);
  return rows[0];
}

export async function createTask(
  input: CreateTaskInput,
  source: Source,
): Promise<{ task: Task; project: Project; project_auto_created: boolean }> {
  const d = parse(createTaskSchema, input);
  const client = await getClient(d.client_id);
  let project: Project | undefined;
  let autoCreated = false;
  if (d.project_id) {
    [project] = await sql()<Project[]>`select * from onboarding_projects where id = ${d.project_id}`;
    if (!project) throw new ServiceError("NOT_FOUND", `No onboarding project found with id ${d.project_id}`);
    if (project.client_id !== client.id)
      throw new ServiceError("VALIDATION", `Project ${d.project_id} does not belong to client ${client.company_name}`);
  } else {
    // Prefer the client's most recent open project; otherwise create one so the task always has a home.
    [project] = await sql()<Project[]>`
      select * from onboarding_projects where client_id = ${client.id}
      order by (status in ('active','planning')) desc, created_at desc limit 1`;
    if (!project) {
      project = await createProject({ client_id: client.id, name: `${client.company_name} Onboarding` }, source);
      autoCreated = true;
    }
  }
  const proj = project;
  const task = (await sql().begin(async (db) => {
    const [t] = await db<Task[]>`
      insert into onboarding_tasks (project_id, client_id, title, description, notes, priority, status, due_date, completed_at)
      values (${proj.id}, ${client.id}, ${d.title}, ${d.description ?? null}, ${d.notes ?? null}, ${d.priority}, ${d.status},
              ${d.due_date ?? null}, ${d.status === "completed" ? db`now()` : null})
      returning *`;
    await log(
      db as unknown as Tx,
      { action: "task_created", description: `Task "${t.title}" added for ${client.company_name}`, client_id: client.id, project_id: proj.id, task_id: t.id },
      source,
    );
    return t;
  })) as Task;
  return { task, project: proj, project_auto_created: autoCreated };
}

export async function updateTask(id: string, input: UpdateTaskInput, source: Source): Promise<TaskWithContext> {
  const tid = parseId(id, "task_id");
  const supplied = defined(parse(updateTaskSchema, input));
  if (Object.keys(supplied).length === 0) throw new ServiceError("VALIDATION", "No fields supplied to update");
  const existing = await getTask(tid);
  const patch = changed(supplied, existing) as Record<string, unknown>;
  if (Object.keys(patch).length === 0) return existing;
  await sql().begin(async (db) => {
    const keys = Object.keys(patch);
    await db`update onboarding_tasks set ${db(patch, keys)} where id = ${tid}`;
    const statusChanged = patch.status !== undefined && patch.status !== existing.status;
    if (statusChanged) {
      if (patch.status === "completed") await db`update onboarding_tasks set completed_at = now() where id = ${tid}`;
      else await db`update onboarding_tasks set completed_at = null where id = ${tid}`;
    }
    const base = { client_id: existing.client_id, project_id: existing.project_id, task_id: tid };
    if (statusChanged && patch.status === "completed") {
      await log(db as unknown as Tx, { ...base, action: "task_completed", description: `Task "${existing.title}" completed (${existing.company_name})` }, source);
    } else {
      const parts = keys.map((k) =>
        k === "status" ? `status → ${label(patch.status as string)}` : k === "priority" ? `priority → ${label(patch.priority as string)}` : k.replace(/_/g, " "),
      );
      await log(
        db as unknown as Tx,
        { ...base, action: "task_updated", description: `Task "${(patch.title as string) ?? existing.title}" updated: ${parts.join(", ")}` },
        source,
      );
    }
  });
  return getTask(tid);
}

export async function deleteTask(id: string, source: Source) {
  const t = await getTask(id);
  await sql().begin(async (db) => {
    await db`delete from onboarding_tasks where id = ${t.id}`;
    await log(
      db as unknown as Tx,
      { action: "task_deleted", description: `Task "${t.title}" deleted (${t.company_name})`, client_id: t.client_id, project_id: t.project_id },
      source,
    );
  });
  return { deleted: true as const, task_id: t.id, title: t.title, company_name: t.company_name };
}

/* --------------------------------------------------------- activity/stats */

export async function listActivity(opts: { client_id?: string; limit?: number } = {}): Promise<Activity[]> {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const cid = opts.client_id ? parseId(opts.client_id, "client_id") : null;
  return sql()<Activity[]>`
    select a.*, c.company_name from activity_logs a left join clients c on c.id = a.client_id
    where (${cid}::uuid is null or a.client_id = ${cid})
    order by a.created_at desc limit ${limit}`;
}

export async function getDashboardStats() {
  const [r] = await sql()<
    {
      total_clients: number;
      active_projects: number;
      completed_onboardings: number;
      pending_tasks: number;
      overdue_tasks: number;
      total_tasks: number;
      completed_tasks: number;
    }[]
  >`
    select
      (select count(*)::int from clients) as total_clients,
      (select count(*)::int from onboarding_projects where status in ('active','planning')) as active_projects,
      (select count(*)::int from clients where status = 'completed') as completed_onboardings,
      (select count(*)::int from onboarding_tasks where status <> 'completed') as pending_tasks,
      (select count(*)::int from onboarding_tasks where status <> 'completed' and due_date < current_date) as overdue_tasks,
      (select count(*)::int from onboarding_tasks) as total_tasks,
      (select count(*)::int from onboarding_tasks where status = 'completed') as completed_tasks`;
  return { ...r, overall_progress: r.total_tasks ? Math.round((100 * r.completed_tasks) / r.total_tasks) : 0 };
}
