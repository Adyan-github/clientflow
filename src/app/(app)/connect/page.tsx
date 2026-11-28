import { headers } from "next/headers";
import { Card, PageHeader } from "@/components/ui";
import { CopyField } from "@/components/copy-button";

export const metadata = { title: "Connect Claude" };

const EXAMPLE =
  "Create a new client called Acme Technologies. Set the contact person as John Smith (john@acme.com), industry SaaS. Create an onboarding project and add five tasks covering documentation collection, account setup, technical integration, team training, and go-live, with sensible due dates over the next 6 weeks.";

export default async function ConnectPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = process.env.APP_URL?.replace(/\/$/, "") || `${proto}://${host}`;
  const endpoint = `${base}/api/mcp`;
  const configured = !!process.env.MCP_API_KEY;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Connect Claude" description="ClientFlow has no built-in AI. Your own Claude operates it through the Model Context Protocol (MCP)." />
      {!configured && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          MCP_API_KEY is not set on the server, so the MCP endpoint is disabled. Add it to your environment variables and redeploy.
        </div>
      )}
      <Card title="1 · Your MCP endpoint">
        <div className="space-y-3 p-4 text-sm text-zinc-600">
          <p>Server URL:</p>
          <CopyField value={endpoint} />
          <p>
            Requests must include your access key (the <code className="rounded bg-zinc-100 px-1">MCP_API_KEY</code> environment variable), either as a{" "}
            <code className="rounded bg-zinc-100 px-1">Authorization: Bearer &lt;key&gt;</code> header or as{" "}
            <code className="rounded bg-zinc-100 px-1">?key=&lt;key&gt;</code> on the URL. The key is never shown in this dashboard.
          </p>
        </div>
      </Card>
      <Card title="2 · Add it to Claude">
        <div className="space-y-4 p-4 text-sm text-zinc-600">
          <div>
            <p className="font-medium text-zinc-900">Claude.ai / Claude Desktop (custom connector)</p>
            <p className="mt-1">Settings → Connectors → Add custom connector. Name it “ClientFlow” and paste this URL with your key:</p>
            <div className="mt-2">
              <CopyField value={`${endpoint}?key=YOUR_MCP_API_KEY`} />
            </div>
          </div>
          <div>
            <p className="font-medium text-zinc-900">Claude Code</p>
            <div className="mt-2">
              <CopyField value={`claude mcp add --transport http clientflow ${endpoint} --header "Authorization: Bearer YOUR_MCP_API_KEY"`} />
            </div>
          </div>
        </div>
      </Card>
      <Card title="3 · Try it">
        <div className="space-y-3 p-4 text-sm text-zinc-600">
          <p>Ask Claude something like:</p>
          <blockquote className="rounded-md border-l-2 border-indigo-400 bg-indigo-50/50 px-3 py-2 text-zinc-800">{EXAMPLE}</blockquote>
          <p>Claude will call ClientFlow&apos;s tools and the records will appear in your dashboard, marked “via Claude” in the activity log.</p>
          <p className="text-xs text-zinc-400">
            Available tools: create_client, create_onboarding_project, create_onboarding_task, update_task, list_clients, get_client_details, list_tasks,
            update_client, delete_task, update_project_status, list_projects, get_dashboard_summary.
          </p>
        </div>
      </Card>
    </div>
  );
}
