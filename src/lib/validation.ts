import { z } from "zod";

export const CLIENT_STATUSES = ["not_started", "in_progress", "completed", "on_hold"] as const;
export const PROJECT_STATUSES = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
export const TASK_STATUSES = ["not_started", "in_progress", "completed", "blocked"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;

export type ClientStatus = (typeof CLIENT_STATUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

/** Turns "" / whitespace into undefined so optional form fields behave like omitted ones. */
const blankToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const isRealDate = (s: string) => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
  .refine(isRealDate, "Not a valid calendar date");

export const uuid = z.string().uuid("Must be a valid UUID");

const optText = (max: number) => z.preprocess(blankToUndef, z.string().trim().max(max).optional());
const optDate = z.preprocess(blankToUndef, dateStr.optional());
/** For updates: undefined = leave unchanged, null or "" = clear the field. */
const clearableText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());
const clearableDate = z.preprocess((v) => (v === "" ? null : v), dateStr.nullable().optional());

const dateOrder = (d: { start_date?: string | null; expected_completion_date?: string | null }) =>
  !d.start_date || !d.expected_completion_date || d.expected_completion_date >= d.start_date;
const dateOrderMsg = { message: "Expected completion date cannot be before the start date", path: ["expected_completion_date"] };

export const createClientSchema = z
  .object({
    company_name: z.string().trim().min(1, "Company name is required").max(200),
    contact_person: z.string().trim().min(1, "Contact person is required").max(200),
    email: z.string().trim().email("Enter a valid email address").max(320),
    phone: optText(50),
    industry: optText(100),
    start_date: optDate,
    expected_completion_date: optDate,
    status: z.enum(CLIENT_STATUSES).optional(),
    notes: optText(10000),
  })
  .refine(dateOrder, dateOrderMsg);

export const updateClientSchema = z
  .object({
    company_name: z.string().trim().min(1).max(200).optional(),
    contact_person: z.string().trim().min(1).max(200).optional(),
    email: z.string().trim().email("Enter a valid email address").max(320).optional(),
    phone: clearableText(50),
    industry: clearableText(100),
    start_date: clearableDate,
    expected_completion_date: clearableDate,
    status: z.enum(CLIENT_STATUSES).optional(),
    notes: clearableText(10000),
  })
  .refine(dateOrder, dateOrderMsg);

export const createProjectSchema = z
  .object({
    client_id: uuid,
    name: z.string().trim().min(1, "Project name is required").max(200),
    description: optText(10000),
    status: z.enum(PROJECT_STATUSES).optional(),
    start_date: optDate,
    expected_completion_date: optDate,
  })
  .refine(dateOrder, dateOrderMsg);

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: clearableText(10000),
    status: z.enum(PROJECT_STATUSES).optional(),
    start_date: clearableDate,
    expected_completion_date: clearableDate,
  })
  .refine(dateOrder, dateOrderMsg);

export const createTaskSchema = z.object({
  client_id: uuid,
  project_id: z.preprocess(blankToUndef, uuid.optional()),
  title: z.string().trim().min(1, "Task title is required").max(300),
  description: optText(10000),
  notes: optText(10000),
  priority: z.enum(PRIORITIES).default("medium"),
  status: z.enum(TASK_STATUSES).default("not_started"),
  due_date: optDate,
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: clearableText(10000),
  notes: clearableText(10000),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  due_date: clearableDate,
});

export const taskFilterSchema = z.object({
  client_id: z.preprocess(blankToUndef, uuid.optional()),
  project_id: z.preprocess(blankToUndef, uuid.optional()),
  status: z.preprocess(blankToUndef, z.enum(TASK_STATUSES).optional()),
  priority: z.preprocess(blankToUndef, z.enum(PRIORITIES).optional()),
  overdue: z.boolean().optional(),
});

export type CreateClientInput = z.input<typeof createClientSchema>;
export type UpdateClientInput = z.input<typeof updateClientSchema>;
export type CreateProjectInput = z.input<typeof createProjectSchema>;
export type UpdateProjectInput = z.input<typeof updateProjectSchema>;
export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
export type TaskFilter = z.input<typeof taskFilterSchema>;

export const LABELS: Record<string, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
  blocked: "Blocked",
  on_hold: "On Hold",
  planning: "Planning",
  active: "Active",
  cancelled: "Cancelled",
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
export const label = (v: string | null | undefined) => (v ? LABELS[v] ?? v : "—");
