import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { listClients } from "@/lib/services";
import { CLIENT_STATUSES, label, type ClientStatus } from "@/lib/validation";
import { Card, PageHeader, ProgressBar, StatusBadge, EmptyState, btn, fmtDate, inputCls } from "@/components/ui";
import { FilterSelect } from "@/components/forms";

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const ctx = await requireCtx();
  const sp = await searchParams;
  const status = (CLIENT_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as ClientStatus) : undefined;
  const clients = await listClients(ctx, { status, search: sp.q });

  return (
    <>
      <PageHeader
        title="Clients"
        description={`${clients.length} client${clients.length === 1 ? "" : "s"}${status ? ` · ${label(status)}` : ""}`}
        actions={
          <Link href="/clients/new" className={btn.primary}>
            <Plus className="h-4 w-4" /> New client
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <form className="flex-1 sm:max-w-xs">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={sp.q} placeholder="Search company, contact, email…" className={inputCls} />
        </form>
        <FilterSelect name="status" value={status} placeholder="All statuses" options={CLIENT_STATUSES.map((s) => ({ value: s, label: label(s) }))} />
      </div>
      <Card>
        {clients.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title={sp.q || status ? "No clients match your filters" : "No clients yet"}
            description={sp.q || status ? "Try clearing the filters." : "Create your first client, or ask Claude to do it via the ClientFlow connector."}
            action={!(sp.q || status) && <Link href="/clients/new" className={btn.primary}>Add client</Link>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs text-zinc-500">
                  <th className="px-4 py-2 font-medium">Company</th>
                  <th className="py-2 pr-4 font-medium">Contact</th>
                  <th className="py-2 pr-4 font-medium">Industry</th>
                  <th className="py-2 pr-4 font-medium">Target date</th>
                  <th className="w-44 py-2 pr-4 font-medium">Progress</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/clients/${c.id}`} className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-xs font-semibold text-zinc-600">
                          {c.company_name.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="font-medium text-zinc-900 hover:text-indigo-600">{c.company_name}</span>
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="text-zinc-800">{c.contact_person}</p>
                      <p className="text-xs text-zinc-500">{c.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-zinc-600">{c.industry ?? "—"}</td>
                    <td className="py-3 pr-4 text-zinc-600">{fmtDate(c.expected_completion_date)}</td>
                    <td className="py-3 pr-4">
                      <ProgressBar value={c.progress_percent} />
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {c.completed_tasks}/{c.total_tasks} tasks{c.overdue_tasks > 0 && <span className="text-red-600"> · {c.overdue_tasks} overdue</span>}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
