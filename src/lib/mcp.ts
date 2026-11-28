import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as svc from "./services";
import { CLIENT_STATUSES, PROJECT_STATUSES, TASK_STATUSES, PRIORITIES } from "./validation";

const DATE = "Date in YYYY-MM-DD format";
const appUrl = () => (process.env.APP_URL || "").replace(/\/$/, "");

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

function ok(message: string, data: unknown): ToolResult {
  return { content: [{ type: "text", text: `${message}\n\n${JSON.stringify(data, null, 2)}` }] };
}

/** Runs a handler and converts thrown errors into MCP tool errors instead of fake successes. */
async function run(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (e) {
    const err = e as Error & { code?: string };
    const known = e instanceof svc.ServiceError;
    if (!known) console.error("[mcp] tool error", e);
    const message = known ? `${err.code}: ${err.message}` : "INTERNAL_ERROR: The operation failed on the server. No changes were confirmed.";
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

const link = (path: string) => (appUrl() ? `${appUrl()}${path}` : path);

export function buildMcpServer(): McpServer {
  const server = new McpServer(
    { name: "clientflow", version: "1.0.0" },
    {
      instructions:
        "ClientFlow is a client onboarding management system. Use these tools to create and manage clients, onboarding projects, and tasks. " +
        "Typical flow: create_client → create_onboarding_project (with the returned client_id) → create_onboarding_task for each task. " +
        "Use list_clients or get_client_details to look up ids before updating. Dates are YYYY-MM-DD. " +
        "Only pass fields the user actually asked to change when updating. Always ask the user to confirm before calling delete_task with confirm=true.",
    },
  );

  server.registerTool(
    "create_client",
    {
      title: "Create client",
      description: "Create a new client in ClientFlow. Returns the client record including its id.",
      inputSchema: {
        company_name: z.string().describe("Client company name"),
        contact_person: z.string().describe("Primary contact's full name"),
        email: z.string().describe("Primary contact's email address"),
        phone: z.string().optional().describe("Contact phone number"),
        industry: z.string().optional().describe("Client industry, e.g. SaaS, Retail, Healthcare"),
        start_date: z.string().optional().describe(`Onboarding start date. ${DATE}`),
        expected_completion_date: z.string().optional().describe(`Expected onboarding completion date. ${DATE}`),
        notes: z.string().optional().describe("Free-form notes about the client"),
      },
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    (args) =>
      run(async () => {
        const c = await svc.createClient(args, "mcp");
        return ok(`Created client "${c.company_name}" (id ${c.id}). View: ${link(`/clients/${c.id}`)}`, c);
      }),
  );

  server.registerTool(
    "create_onboarding_project",
    {
      title: "Create onboarding project",
      description: "Create an onboarding project for an existing client. Dates default to the client's dates when omitted.",
      inputSchema: {
        client_id: z.string().describe("UUID of the client"),
        project_name: z.string().describe("Project name, e.g. 'Acme Technologies Onboarding'"),
        description: z.string().optional().describe("Project description / scope"),
        start_date: z.string().optional().describe(DATE),
        expected_completion_date: z.string().optional().describe(DATE),
      },
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    ({ project_name, ...rest }) =>
      run(async () => {
        const p = await svc.createProject({ ...rest, name: project_name }, "mcp");
        return ok(`Created onboarding project "${p.name}" (id ${p.id}). View: ${link(`/projects/${p.id}`)}`, p);
      }),
  );

  server.registerTool(
    "create_onboarding_task",
    {
      title: "Create onboarding task",
      description:
        "Create a task in a client's onboarding project. If project_id is omitted the client's most recent active project is used; " +
        "if the client has no project, one is created automatically.",
      inputSchema: {
        client_id: z.string().describe("UUID of the client"),
        task_title: z.string().describe("Short task title"),
        description: z.string().optional().describe("Task details / acceptance criteria"),
        priority: z.enum(PRIORITIES).optional().describe("Defaults to medium"),
        due_date: z.string().optional().describe(DATE),
        project_id: z.string().optional().describe("UUID of a specific onboarding project (optional)"),
        status: z.enum(TASK_STATUSES).optional().describe("Defaults to not_started"),
        notes: z.string().optional().describe("Internal notes"),
      },
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    ({ task_title, ...rest }) =>
      run(async () => {
        const r = await svc.createTask({ ...rest, title: task_title }, "mcp");
        const extra = r.project_auto_created ? ` A new project "${r.project.name}" was created for it.` : "";
        return ok(`Created task "${r.task.title}" (id ${r.task.id}) in project "${r.project.name}".${extra}`, r);
      }),
  );

  server.registerTool(
    "update_task",
    {
      title: "Update task",
      description: "Update an existing task. Only the fields you supply are changed; omit everything the user did not ask to change.",
      inputSchema: {
        task_id: z.string().describe("UUID of the task"),
        status: z.enum(TASK_STATUSES).optional(),
        priority: z.enum(PRIORITIES).optional(),
        due_date: z.string().nullable().optional().describe(`${DATE}; null clears it`),
        description: z.string().nullable().optional(),
        title: z.string().optional(),
        notes: z.string().nullable().optional(),
      },
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    ({ task_id, ...patch }) =>
      run(async () => {
        const t = await svc.updateTask(task_id, patch, "mcp");
        return ok(`Updated task "${t.title}" (${Object.keys(patch).filter((k) => (patch as Record<string, unknown>)[k] !== undefined).join(", ")}).`, t);
      }),
  );

  server.registerTool(
    "list_clients",
    {
      title: "List clients",
      description: "List all clients with onboarding status and task progress.",
      inputSchema: {
        status: z.enum(CLIENT_STATUSES).optional().describe("Filter by client onboarding status"),
        search: z.string().optional().describe("Match company, contact name or email"),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      run(async () => {
        const rows = await svc.listClients(args);
        const data = rows.map((c) => ({
          id: c.id,
          company_name: c.company_name,
          contact_person: c.contact_person,
          email: c.email,
          industry: c.industry,
          status: c.status,
          expected_completion_date: c.expected_completion_date,
          projects: c.project_count,
          tasks: { total: c.total_tasks, completed: c.completed_tasks, overdue: c.overdue_tasks },
          progress_percent: c.progress_percent,
        }));
        return ok(`${rows.length} client(s).`, data);
      }),
  );

  server.registerTool(
    "get_client_details",
    {
      title: "Get client details",
      description: "Get a client's full record, onboarding projects, tasks, progress and recent activity.",
      inputSchema: { client_id: z.string().describe("UUID of the client") },
      annotations: { readOnlyHint: true },
    },
    ({ client_id }) =>
      run(async () => {
        const d = await svc.getClientDetails(client_id);
        return ok(`${d.client.company_name}: ${d.progress.progress_percent}% complete. View: ${link(`/clients/${d.client.id}`)}`, d);
      }),
  );

  server.registerTool(
    "list_tasks",
    {
      title: "List tasks",
      description: "List onboarding tasks, optionally filtered by client, project, status, priority, or overdue.",
      inputSchema: {
        client_id: z.string().optional(),
        project_id: z.string().optional(),
        status: z.enum(TASK_STATUSES).optional(),
        priority: z.enum(PRIORITIES).optional(),
        overdue: z.boolean().optional().describe("Only tasks past their due date and not completed"),
      },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      run(async () => {
        const rows = await svc.listTasks(args);
        return ok(`${rows.length} task(s).`, rows);
      }),
  );

  server.registerTool(
    "update_client",
    {
      title: "Update client",
      description: "Update an existing client's information. Only supplied fields are changed.",
      inputSchema: {
        client_id: z.string().describe("UUID of the client"),
        company_name: z.string().optional(),
        contact_person: z.string().optional(),
        email: z.string().optional(),
        phone: z.string().nullable().optional(),
        industry: z.string().nullable().optional(),
        start_date: z.string().nullable().optional().describe(DATE),
        expected_completion_date: z.string().nullable().optional().describe(DATE),
        status: z.enum(CLIENT_STATUSES).optional(),
        notes: z.string().nullable().optional(),
      },
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    ({ client_id, ...patch }) =>
      run(async () => {
        const c = await svc.updateClient(client_id, patch, "mcp");
        return ok(`Updated client "${c.company_name}".`, c);
      }),
  );

  server.registerTool(
    "delete_task",
    {
      title: "Delete task",
      description:
        "Permanently delete a task. You MUST confirm with the user first. Call with confirm=false (or omitted) to preview what will be deleted; " +
        "call with confirm=true only after the user explicitly agrees.",
      inputSchema: {
        task_id: z.string().describe("UUID of the task"),
        confirm: z.boolean().optional().describe("Must be true to actually delete"),
      },
      annotations: { destructiveHint: true, idempotentHint: false },
    },
    ({ task_id, confirm }) =>
      run(async () => {
        if (confirm !== true) {
          const t = await svc.getTask(task_id);
          return ok(
            `Not deleted yet. Ask the user to confirm deleting task "${t.title}" for ${t.company_name}, then call delete_task again with confirm=true.`,
            { task_id: t.id, title: t.title, company_name: t.company_name, status: t.status },
          );
        }
        const r = await svc.deleteTask(task_id, "mcp");
        return ok(`Deleted task "${r.title}" (${r.company_name}).`, r);
      }),
  );

  server.registerTool(
    "update_project_status",
    {
      title: "Update project status",
      description:
        "Set an onboarding project's status. When every project of a client is completed, the client's onboarding is marked completed.",
      inputSchema: {
        project_id: z.string().describe("UUID of the onboarding project"),
        status: z.enum(PROJECT_STATUSES),
      },
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    ({ project_id, status }) =>
      run(async () => {
        const p = await svc.updateProject(project_id, { status }, "mcp");
        return ok(`Project "${p.name}" is now ${status}.`, p);
      }),
  );

  server.registerTool(
    "list_projects",
    {
      title: "List onboarding projects",
      description: "List onboarding projects with progress, optionally for one client or status.",
      inputSchema: { client_id: z.string().optional(), status: z.enum(PROJECT_STATUSES).optional() },
      annotations: { readOnlyHint: true },
    },
    (args) =>
      run(async () => {
        const rows = await svc.listProjects(args);
        return ok(`${rows.length} project(s).`, rows);
      }),
  );

  server.registerTool(
    "get_dashboard_summary",
    {
      title: "Get dashboard summary",
      description: "Get portfolio-wide onboarding metrics: clients, active projects, pending/overdue tasks and overall progress.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () => {
        const s = await svc.getDashboardStats();
        return ok("Onboarding dashboard summary.", s);
      }),
  );

  return server;
}
