import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { Users, FolderKanban, CheckCircle2, ListTodo, AlertCircle, TrendingUp, Plus, Plug } from "lucide-react";
import { getDashboardStats, listActivity, listClients, listTasks } from "@/lib/services";
import { Card, PageHeader, ProgressBar, StatusBadge, EmptyState, btn, fmtDate } from "@/components/ui";
import { ActivityFeed } from "@/components/activity-feed";
import { TaskTable } from "@/components/task-table";

export const metadata = { title: "Overview" };

function Stat({ label, value, icon: Icon, tone = "text-zinc-500", href }: { label: string; value: React.ReactNode; icon: typeof Users; tone?: string; href: string }) {
  return (
    <Link href={href} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm transition-colors hover:border-zinc-300">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        <Icon className={`h-4 w-4 ${tone}`} />
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-zinc-900">{value}</div>
    </Link>
  );
}

export default async function OverviewPage() {
  const ctx = await requireCtx();
  const [stats, activity, clients, overdue] = await Promise.all([
    getDashboardStats(ctx),
    listActivity(ctx, { limit: 8 }),
    listClients(ctx),
    listTasks(ctx, { overdue: true }),
  ]);
  const active = clients.filter((c) => c.status === "in_progress" || c.status === "not_started").slice(0, 6);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Onboarding health across all of your clients."
        actions={
          <Link href="/clients/new" className={btn.primary}>
            <Plus className="h-4 w-4" /> New client
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total clients" value={stats.total_clients} icon={Users} href="/clients" />
        <Stat label="Active projects" value={stats.active_projects} icon={FolderKanban} tone="text-blue-500" href="/projects" />
        <Stat label="Completed" value={stats.completed_onboardings} icon={CheckCircle2} tone="text-emerald-500" href="/clients?status=completed" />
        <Stat label="Pending tasks" value={stats.pending_tasks} icon={ListTodo} tone="text-indigo-500" href="/tasks" />
        <Stat label="Overdue tasks" value={<span className={stats.overdue_tasks ? "text-red-600" : ""}>{stats.overdue_tasks}</span>} icon={AlertCircle} tone="text-red-500" href="/tasks?overdue=1" />
        <Link href="/tasks" className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm transition-colors hover:border-zinc-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Overall progress</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{stats.overall_progress}%</div>
          <ProgressBar value={stats.overall_progress} className="mt-1 [&>span]:hidden" />
        </Link>
      </div>

      {stats.total_clients === 0 && (
        <Card className="mt-6">
          <EmptyState
            icon={<Plug className="h-5 w-5" />}
            title="Your workspace is empty"
            description="Add your first client here, or connect Claude and ask it to set up a client onboarding for you."
            action={
              <div className="flex gap-2">
                <Link href="/clients/new" className={btn.primary}>Add client</Link>
                <Link href="/connect" className={btn.secondary}>Connect Claude</Link>
              </div>
            }
          />
        </Card>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-5">
        <Card title="Active clients" className="lg:col-span-3" action={<Link href="/clients" className="text-xs font-medium text-indigo-600 hover:underline">View all</Link>}>
          {active.length === 0 ? (
            <EmptyState title="No active onboardings" description="Clients that are being onboarded will show here." />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {active.map((c) => (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-zinc-50/60">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-xs font-semibold text-zinc-600">
                      {c.company_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900">{c.company_name}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {c.completed_tasks}/{c.total_tasks} tasks · due {fmtDate(c.expected_completion_date)}
                      </p>
                    </div>
                    <ProgressBar value={c.progress_percent} className="hidden w-32 sm:flex" />
                    <StatusBadge status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent activity" className="lg:col-span-2" action={<Link href="/activity" className="text-xs font-medium text-indigo-600 hover:underline">View all</Link>}>
          <ActivityFeed items={activity} />
        </Card>
      </div>

      {overdue.length > 0 && (
        <Card title={`Overdue tasks (${overdue.length})`} className="mt-6">
          <TaskTable tasks={overdue.slice(0, 8)} backHref="/" />
        </Card>
      )}
    </>
  );
}
