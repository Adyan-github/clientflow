import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { CheckSquare, X } from "lucide-react";
import { listClients, listTasks } from "@/lib/services";
import { PRIORITIES, TASK_STATUSES, label, uuid, type Priority, type TaskStatus } from "@/lib/validation";
import { Card, PageHeader, EmptyState, btn } from "@/components/ui";
import { FilterSelect } from "@/components/forms";
import { TaskTable } from "@/components/task-table";

export const metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const status = (TASK_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as TaskStatus) : undefined;
  const priority = (PRIORITIES as readonly string[]).includes(sp.priority ?? "") ? (sp.priority as Priority) : undefined;
  const client_id = uuid.safeParse(sp.client).success ? sp.client : undefined;
  const overdue = sp.overdue === "1";
  const [tasks, clients] = await Promise.all([listTasks(ctx, { status, priority, client_id, overdue }), listClients(ctx)]);
  const filtered = !!(status || priority || client_id || overdue);
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader title="Tasks" description={`${tasks.length} task${tasks.length === 1 ? "" : "s"}${overdue ? " · overdue only" : ""}`} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterSelect name="status" value={status} placeholder="All statuses" options={TASK_STATUSES.map((s) => ({ value: s, label: label(s) }))} />
        <FilterSelect name="priority" value={priority} placeholder="All priorities" options={PRIORITIES.map((s) => ({ value: s, label: label(s) }))} />
        <FilterSelect name="client" value={client_id} placeholder="All clients" options={clients.map((c) => ({ value: c.id, label: c.company_name }))} />
        <Link href={overdue ? "/tasks" : "/tasks?overdue=1"} className={overdue ? `${btn.secondary} border-red-200 bg-red-50 text-red-700` : btn.secondary}>
          Overdue
        </Link>
        {filtered && (
          <Link href="/tasks" className={btn.ghost}>
            <X className="h-3.5 w-3.5" /> Clear
          </Link>
        )}
      </div>
      <Card>
        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title={filtered ? "No tasks match these filters" : "No tasks yet"}
            description={filtered ? "Try a different filter." : "Tasks are added inside a client's onboarding project — or by Claude."}
          />
        ) : (
          <TaskTable tasks={tasks} backHref={`/tasks${qs ? `?${qs}` : ""}`} />
        )}
      </Card>
    </>
  );
}
