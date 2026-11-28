import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { ChevronLeft, ListTodo } from "lucide-react";
import { getProject, listTasks } from "@/lib/services";
import { orNotFound } from "@/lib/page-utils";
import { deleteProjectAction } from "@/app/actions";
import { Card, PageHeader, ProgressBar, EmptyState, btn, fmtDate } from "@/components/ui";
import { ConfirmDeleteButton, NewTaskForm, ProjectEditToggle, ProjectStatusSelect } from "@/components/forms";
import { TaskTable } from "@/components/task-table";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCtx();
  const { id } = await params;
  const project = await orNotFound(getProject(ctx, id));
  const tasks = await listTasks(ctx, { project_id: project.id });
  const del = deleteProjectAction.bind(null, project.id, project.client_id);
  return (
    <>
      <Link href="/projects" className={`${btn.ghost} -ml-2 mb-3`}>
        <ChevronLeft className="h-4 w-4" /> Projects
      </Link>
      <PageHeader
        title={project.name}
        description={
          <>
            <Link href={`/clients/${project.client_id}`} className="font-medium text-zinc-700 hover:text-indigo-600 hover:underline">
              {project.company_name}
            </Link>{" "}
            · {fmtDate(project.start_date)} → {fmtDate(project.expected_completion_date)}
          </>
        }
        actions={
          <>
            <ConfirmDeleteButton action={del} label="Delete" confirmText={`Delete project "${project.name}" and all of its tasks?`} />
            <ProjectEditToggle project={project} />
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="mb-2 text-xs font-medium text-zinc-500">Status</p>
          <ProjectStatusSelect key={project.status} id={project.id} status={project.status} />
        </Card>
        <Card className="p-4">
          <p className="mb-2 text-xs font-medium text-zinc-500">Progress</p>
          <ProgressBar value={project.progress_percent} />
        </Card>
        <Card className="p-4">
          <p className="mb-1 text-xs font-medium text-zinc-500">Tasks</p>
          <p className="text-sm text-zinc-800">
            {project.completed_tasks} done · {project.open_tasks} open
            {project.overdue_tasks > 0 && <span className="text-red-600"> · {project.overdue_tasks} overdue</span>}
          </p>
        </Card>
      </div>
      {project.description && (
        <Card className="mb-6 p-4">
          <p className="mb-1 text-xs font-medium text-zinc-500">Description</p>
          <p className="whitespace-pre-wrap text-sm text-zinc-700">{project.description}</p>
        </Card>
      )}
      <Card title="Tasks">
        {tasks.length === 0 ? (
          <EmptyState icon={<ListTodo className="h-5 w-5" />} title="No tasks yet" description="Add the first task for this onboarding." />
        ) : (
          <TaskTable tasks={tasks} showClient={false} backHref={`/projects/${project.id}`} />
        )}
        <div className="border-t border-zinc-100 p-3">
          <NewTaskForm clientId={project.client_id} projectId={project.id} />
        </div>
      </Card>
    </>
  );
}
