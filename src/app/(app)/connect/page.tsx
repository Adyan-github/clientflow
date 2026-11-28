import { headers } from "next/headers";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { CopyField } from "@/components/copy-button";
import { baseUrlFrom } from "@/lib/url";

export const metadata = { title: "Connect Claude" };

const EXAMPLE =
  "Create a new client called Acme Technologies. Set the contact person as John Smith (john@acme.com), industry SaaS. Create an onboarding project and add five tasks covering documentation collection, account setup, technical integration, team training, and go-live, with sensible due dates over the next 6 weeks.";

export default async function ConnectPage() {
  const endpoint = `${baseUrlFrom(await headers())}/api/mcp`;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Connect Claude" description="ClientFlow has no built-in AI. Your own Claude operates it through the Model Context Protocol (MCP)." />
      <Card title="1 · Add ClientFlow to Claude">
        <div className="space-y-4 p-4 text-sm text-zinc-600">
          <ol className="ml-4 list-decimal space-y-2">
            <li>In Claude, open <span className="font-medium text-zinc-900">Settings → Connectors → Add custom connector</span>.</li>
            <li>Name it <span className="font-medium text-zinc-900">ClientFlow</span> and paste this URL:</li>
          </ol>
          <CopyField value={endpoint} />
          <ol start={3} className="ml-4 list-decimal space-y-2">
            <li>Click <span className="font-medium text-zinc-900">Connect</span>. A ClientFlow window opens — sign in and click <span className="font-medium text-zinc-900">Allow access</span>.</li>
          </ol>
          <p className="text-xs text-zinc-400">
            No keys to copy: Claude connects to the workspace you choose. Disconnect anytime in <Link href="/settings" className="underline">Settings</Link>.
          </p>
        </div>
      </Card>
      <Card title="2 · Try it">
        <div className="space-y-3 p-4 text-sm text-zinc-600">
          <p>In a new chat, turn on the ClientFlow connector and ask:</p>
          <blockquote className="rounded-md border-l-2 border-indigo-400 bg-indigo-50/50 px-3 py-2 text-zinc-800">{EXAMPLE}</blockquote>
          <p>Records appear in your dashboard, marked “via Claude” in the activity log.</p>
        </div>
      </Card>
      <Card title="Other MCP clients (Claude Code, scripts)">
        <div className="space-y-3 p-4 text-sm text-zinc-600">
          <p>Claude Code also supports sign-in:</p>
          <CopyField value={`claude mcp add --transport http clientflow ${endpoint}`} />
          <p>
            Or create an API key in <Link href="/settings" className="font-medium text-indigo-600 hover:underline">Settings</Link> and send it as{" "}
            <code className="rounded bg-zinc-100 px-1">Authorization: Bearer cfk_…</code>.
          </p>
        </div>
      </Card>
    </div>
  );
}
