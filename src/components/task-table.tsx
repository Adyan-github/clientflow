import Link from "next/link";
import clsx from "clsx";
import { Pencil, CalendarDays } from "lucide-react";
import type { TaskWithContext } from "@/lib/services";
import { PriorityBadge, fmtDate } from "./ui";
import { TaskCheckbox, TaskStatusSelect, DeleteTaskButton } from "./forms";

export function TaskTable({ tasks, showClient = true, backHref }: { tasks: TaskWithContext[]; showClient?: boolean; backHref: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-xs font-medium text-zinc-500">
            <th className="w-8 py-2 pl-4" />
            <th className="py-2 pr-4 font-medium">Task</th>
            {showClient && <th className="py-2 pr-4 font-medium">Client</th>}
            <th className="py-2 pr-4 font-medium">Priority</th>
            <th className="py-2 pr-4 font-medium">Due</th>
            <th className="py-2 pr-4 font-medium">Status</th>
            <th className="w-16 py-2 pr-4" />
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {tasks.map((t) => (
            <tr key={t.id} className="group hover:bg-zinc-50/60">
              <td className="py-2.5 pl-4 align-top">
                <div className="pt-0.5">
                  <TaskCheckbox id={t.id} status={t.status} />
                </div>
              </td>
              <td className="max-w-md py-2.5 pr-4 align-top">
                <Link
                  href={`/tasks/${t.id}?back=${encodeURIComponent(backHref)}`}
                  className={clsx("font-medium hover:text-indigo-600", t.status === "completed" ? "text-zinc-400 line-through" : "text-zinc-900")}
                >
                  {t.title}
                </Link>
                {t.description && <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">{t.description}</p>}
              </td>
              {showClient && (
                <td className="py-2.5 pr-4 align-top">
                  <Link href={`/clients/${t.client_id}`} className="text-zinc-700 hover:text-indigo-600 hover:underline">
                    {t.company_name}
                  </Link>
                  <p className="text-xs text-zinc-400">{t.project_name}</p>
                </td>
              )}
              <td className="py-2.5 pr-4 align-top">
                <PriorityBadge priority={t.priority} />
              </td>
              <td className="whitespace-nowrap py-2.5 pr-4 align-top">
                <span className={clsx("inline-flex items-center gap-1 text-xs", t.is_overdue ? "font-medium text-red-600" : "text-zinc-600")}>
                  <CalendarDays className="h-3 w-3" />
                  {fmtDate(t.due_date)}
                  {t.is_overdue && <span className="ml-1 rounded bg-red-50 px-1 text-[10px] uppercase">Overdue</span>}
                </span>
              </td>
              <td className="py-2.5 pr-4 align-top">
                <TaskStatusSelect key={t.status} id={t.id} status={t.status} />
              </td>
              <td className="py-2.5 pr-4 text-right align-top">
                <div className="flex justify-end gap-0.5 opacity-60 group-hover:opacity-100">
                  <Link href={`/tasks/${t.id}?back=${encodeURIComponent(backHref)}`} aria-label="Edit task" className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>
                  <DeleteTaskButton id={t.id} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
