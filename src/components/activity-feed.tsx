import { UserPlus, FolderPlus, ListPlus, RefreshCw, CheckCircle2, Trash2, Pencil, Flag } from "lucide-react";
import type { Activity } from "@/lib/services";
import { SourceTag, timeAgo, EmptyState } from "./ui";

const ICONS: Record<string, { icon: typeof UserPlus; cls: string }> = {
  client_created: { icon: UserPlus, cls: "bg-indigo-50 text-indigo-600" },
  client_updated: { icon: Pencil, cls: "bg-zinc-100 text-zinc-600" },
  client_deleted: { icon: Trash2, cls: "bg-red-50 text-red-600" },
  project_created: { icon: FolderPlus, cls: "bg-sky-50 text-sky-600" },
  project_updated: { icon: Pencil, cls: "bg-zinc-100 text-zinc-600" },
  project_status_changed: { icon: Flag, cls: "bg-amber-50 text-amber-600" },
  project_deleted: { icon: Trash2, cls: "bg-red-50 text-red-600" },
  task_created: { icon: ListPlus, cls: "bg-violet-50 text-violet-600" },
  task_updated: { icon: RefreshCw, cls: "bg-zinc-100 text-zinc-600" },
  task_completed: { icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-600" },
  task_deleted: { icon: Trash2, cls: "bg-red-50 text-red-600" },
};

export function ActivityFeed({ items, showClient = true }: { items: Activity[]; showClient?: boolean }) {
  if (!items.length) return <EmptyState title="No activity yet" description="Changes made in ClientFlow or through Claude will appear here." />;
  return (
    <ul className="divide-y divide-zinc-100">
      {items.map((a) => {
        const { icon: Icon, cls } = ICONS[a.action] ?? ICONS.task_updated;
        return (
          <li key={a.id} className="flex items-start gap-3 px-4 py-3">
            <div className={`mt-0.5 rounded-md p-1.5 ${cls}`}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-zinc-800">{a.description}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span>{timeAgo(a.created_at)}</span>
                {a.actor && <span>· {a.actor}</span>}
                {showClient && a.company_name && <span>· {a.company_name}</span>}
                <SourceTag source={a.source} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
