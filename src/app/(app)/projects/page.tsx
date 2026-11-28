import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { Plus, FolderKanban } from "lucide-react";
import { listProjects } from "@/lib/services";
import { PROJECT_STATUSES, label, type ProjectStatus } from "@/lib/validation";
import { Card, PageHeader, ProgressBar, StatusBadge, EmptyState, btn, fmtDate } from "@/components/ui";
import { FilterSelect } from "@/components/forms";

export const metadata = { title: "Onboarding Projects" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const status = (PROJECT_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as ProjectStatus) : undefined;
  const projects = await listProjects(ctx, { status });
  return (
    <>
      <PageHeader
        title="Onboarding Projects"
        description={`${projects.length} project${projects.length === 1 ? "" : "s"}`}
        actions={
          <Link href="/projects/new" className={btn.primary}>
            <Plus className="h-4 w-4" /> New project
          </Link>
        }
      />
      <div className="mb-4">
        <FilterSelect name="status" value={status} placeholder="All statuses" options={PROJECT_STATUSES.map((s) => ({ value: s, label: label(s) }))} />
      </div>
      {projects.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title="No onboarding projects"
            description="Projects group the tasks for a client's onboarding."
            action={<Link href="/projects/new" className={btn.primary}>Create project</Link>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="flex flex-col rounded-lg border border-zinc-200 bg-white p-4 shadow-sm transition-colors hover:border-zinc-300">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-900">{p.name}</p>
                  <p className="truncate text-xs text-zinc-500">{p.company_name}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              {p.description && <p className="mt-3 line-clamp-2 text-xs text-zinc-500">{p.description}</p>}
              <div className="mt-auto pt-4">
                <ProgressBar value={p.progress_percent} />
                <div className="mt-2 flex justify-between text-xs text-zinc-500">
                  <span>
                    {p.completed_tasks}/{p.total_tasks} tasks
                    {p.overdue_tasks > 0 && <span className="text-red-600"> · {p.overdue_tasks} overdue</span>}
                  </span>
                  <span>Due {fmtDate(p.expected_completion_date)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
