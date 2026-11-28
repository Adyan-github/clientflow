import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getTask } from "@/lib/services";
import { orNotFound } from "@/lib/page-utils";
import { Card, PageHeader, btn, fmtDate, timeAgo } from "@/components/ui";
import { TaskEditForm } from "@/components/forms";

export const metadata = { title: "Edit task" };

export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string }> }) {
  const ctx = await requireCtx();
  const { id } = await params;
  const { back } = await searchParams;
  const task = await orNotFound(getTask(ctx, id));
  const backHref = back && back.startsWith("/") && !back.startsWith("//") ? back : "/tasks";
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={backHref} className={`${btn.ghost} -ml-2 mb-3`}>
        <ChevronLeft className="h-4 w-4" /> Back
      </Link>
      <PageHeader
        title="Edit task"
        description={
          <>
            <Link href={`/clients/${task.client_id}`} className="font-medium text-zinc-700 hover:underline">{task.company_name}</Link> ·{" "}
            <Link href={`/projects/${task.project_id}`} className="hover:underline">{task.project_name}</Link>
          </>
        }
      />
      <Card className="p-5">
        <TaskEditForm task={task} backHref={backHref} />
      </Card>
      <p className="mt-3 text-xs text-zinc-400">
        Created {fmtDate(task.created_at)} · updated {timeAgo(task.updated_at)}
        {task.completed_at && <> · completed {fmtDate(task.completed_at)}</>}
      </p>
    </div>
  );
}
