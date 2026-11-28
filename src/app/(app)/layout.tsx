import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { getSession } from "@/lib/session";
import { listMemberships } from "@/lib/accounts";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const memberships = await listMemberships(session.user.id);
  return (
    <div className="min-h-screen">
      <Sidebar
        user={{ name: session.user.name, email: session.user.email }}
        workspace={session.workspace}
        workspaces={memberships.map((m) => ({ id: m.workspace_id, name: m.name }))}
      />
      <main className="lg:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
