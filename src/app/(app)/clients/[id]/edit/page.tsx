import { requireCtx } from "@/lib/session";
import { getClient } from "@/lib/services";
import { orNotFound } from "@/lib/page-utils";
import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/forms";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireCtx();
  const { id } = await params;
  const client = await orNotFound(getClient(ctx, id));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${client.company_name}`} />
      <Card className="p-5">
        <ClientForm client={client} />
      </Card>
    </div>
  );
}
