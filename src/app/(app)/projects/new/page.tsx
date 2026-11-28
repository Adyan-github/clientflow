import { requireCtx } from "@/lib/session";
import Link from "next/link";
import { listClients } from "@/lib/services";
import { Card, PageHeader, EmptyState, btn } from "@/components/ui";
import { NewProjectForm } from "@/components/forms";

export const metadata = { title: "New project" };

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const ctx = await requireCtx();
  const { client } = await searchParams;
  const clients = await listClients(ctx);
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New onboarding project" />
      <Card className="p-5">
        {clients.length === 0 ? (
          <EmptyState title="Create a client first" action={<Link href="/clients/new" className={btn.primary}>New client</Link>} />
        ) : (
          <NewProjectForm clients={clients} defaultClientId={client} />
        )}
      </Card>
    </div>
  );
}
