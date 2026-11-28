import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { ChevronLeft, Pencil, Mail, Phone, Building2, CalendarDays, FolderKanban, ListTodo } from "lucide-react";
import { getClientDetails } from "@/lib/services";
import { orNotFound } from "@/lib/page-utils";
import { deleteClientAction } from "@/app/actions";
import { Card, PageHeader, ProgressBar, StatusBadge, EmptyState, btn, fmtDate } from "@/components/ui";
import { ConfirmDeleteButton, NewTaskForm, NewProjectForm } from "@/components/forms";
import { TaskTable } from "@/components/task-table";
import { ActivityFeed } from "@/components/activity-feed";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCtx();
  const { id } = await params;
  try {
    const d = await getClientDetails(ctx, id);
    return { title: d.client.company_name };
  } catch {
    return { title: "Client" };
  }
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCtx();
  const { id } = await params;
  const { client, progress, projects, tasks, activity } = await orNotFound(getClientDetails(ctx, id));
  const del = deleteClientAction.bind(null, client.id);

  return (
    <>
      <Link href="/clients" className={`${btn.ghost} -ml-2 mb-3`}>
        <ChevronLeft className="h-4 w-4" /> Clients
      </Link>
      <PageHeader
        title={client.company_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={client.status} />
            {client.industry && <span>{client.industry}</span>}
          </span>
        }
        actions={
          <>
            <ConfirmDeleteButton action={del} label="Delete" confirmText={`Delete ${client.company_name} and all of its projects and tasks? This cannot be undone.`} />
            <Link href={`/clients/${client.id}/edit`} className={btn.secondary}>
              <Pencil className="h-3.5 w-3.5" /> Edit client
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-700">Onboarding progress</span>
              <span className="text-xs text-zinc-500">
                {progress.completed_tasks} of {progress.total_tasks} tasks completed
                {progress.overdue_tasks > 0 && <span className="text-red-600"> · {progress.overdue_tasks} overdue</span>}
              </span>
            </div>
            <ProgressBar value={progress.progress_percent} className="mt-2" />
          </Card>

          {projects.length === 0 ? (
            <Card title="Onboarding project">
              <div className="p-4">
                <p className="mb-4 text-sm text-zinc-500">This client has no onboarding project yet. Create one to start adding tasks.</p>
                <NewProjectForm clients={[client]} defaultClientId={client.id} />
              </div>
            </Card>
          ) : (
            projects.map((p) => {
              const ptasks = tasks.filter((t) => t.project_id === p.id);
              return (
                <Card
                  key={p.id}
                  title={p.name}
                  action={
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.status} />
                      <Link href={`/projects/${p.id}`} className="text-xs font-medium text-indigo-600 hover:underline">
                        Open project
                      </Link>
                    </div>
                  }
                >
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">
                    <span>Start {fmtDate(p.start_date)}</span>
                    <span>Target {fmtDate(p.expected_completion_date)}</span>
                    <ProgressBar value={p.progress_percent} className="w-40" />
                  </div>
                  {ptasks.length === 0 ? (
                    <EmptyState icon={<ListTodo className="h-5 w-5" />} title="No tasks yet" description="Add tasks here or ask Claude to generate an onboarding checklist." />
                  ) : (
                    <TaskTable tasks={ptasks} showClient={false} backHref={`/clients/${client.id}`} />
                  )}
                  <div className="border-t border-zinc-100 p-3">
                    <NewTaskForm clientId={client.id} projectId={p.id} />
                  </div>
                </Card>
              );
            })
          )}
          {projects.length > 0 && (
            <Link href={`/projects/new?client=${client.id}`} className={btn.secondary}>
              <FolderKanban className="h-3.5 w-3.5" /> Add another project
            </Link>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Details">
            <dl className="space-y-3 p-4 text-sm">
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-4 w-4 text-zinc-400" />
                <div>
                  <dt className="text-xs text-zinc-500">Contact</dt>
                  <dd className="text-zinc-900">{client.contact_person}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-zinc-400" />
                <div className="min-w-0">
                  <dt className="text-xs text-zinc-500">Email</dt>
                  <dd className="truncate">
                    <a href={`mailto:${client.email}`} className="text-indigo-600 hover:underline">{client.email}</a>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 text-zinc-400" />
                <div>
                  <dt className="text-xs text-zinc-500">Phone</dt>
                  <dd className="text-zinc-900">{client.phone ?? "—"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-4 w-4 text-zinc-400" />
                <div>
                  <dt className="text-xs text-zinc-500">Onboarding window</dt>
                  <dd className="text-zinc-900">
                    {fmtDate(client.start_date)} → {fmtDate(client.expected_completion_date)}
                  </dd>
                </div>
              </div>
            </dl>
            {client.notes && (
              <div className="border-t border-zinc-100 p-4">
                <p className="mb-1 text-xs text-zinc-500">Notes</p>
                <p className="whitespace-pre-wrap text-sm text-zinc-700">{client.notes}</p>
              </div>
            )}
          </Card>
          <Card title="Activity">
            <ActivityFeed items={activity} showClient={false} />
          </Card>
        </div>
      </div>
    </>
  );
}
