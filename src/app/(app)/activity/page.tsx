import { requireCtx } from "@/lib/session";
import { listActivity } from "@/lib/services";
import { Card, PageHeader } from "@/components/ui";
import { ActivityFeed } from "@/components/activity-feed";

export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  const ctx = await requireCtx();
  const items = await listActivity(ctx, { limit: 200 });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Activity" description="An audit trail of changes made in ClientFlow and by Claude." />
      <Card>
        <ActivityFeed items={items} />
      </Card>
    </div>
  );
}
