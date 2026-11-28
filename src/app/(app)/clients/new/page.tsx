import { Card, PageHeader } from "@/components/ui";
import { ClientForm } from "@/components/forms";

export const metadata = { title: "New client" };

export default function NewClientPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New client" description="Add a client and start their onboarding." />
      <Card className="p-5">
        <ClientForm />
      </Card>
    </div>
  );
}
