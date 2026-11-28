import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/auth-card";
import { btn, inputCls } from "@/components/ui";
import { getOAuthClient, listMemberships } from "@/lib/accounts";
import { getSession } from "@/lib/session";
import { approveOAuthAction, denyOAuthAction } from "@/app/actions";

export const metadata = { title: "Authorize access" };
export const dynamic = "force-dynamic";

type Params = Record<string, string | undefined>;

function ErrorCard({ message }: { message: string }) {
  return <AuthCard title="Can't connect" subtitle={message}>{null}</AuthCard>;
}

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const client = p.client_id ? await getOAuthClient(p.client_id) : null;
  // Without a trusted client + redirect URI we must not redirect anywhere: show the error here.
  if (!client) return <ErrorCard message="Unknown application (client_id). Try removing and re-adding the connector." />;
  if (!p.redirect_uri || !client.redirect_uris.includes(p.redirect_uri)) return <ErrorCard message="The redirect URI is not registered for this application." />;

  const back = (error: string, description: string) => {
    const u = new URL(p.redirect_uri!);
    u.searchParams.set("error", error);
    u.searchParams.set("error_description", description);
    if (p.state) u.searchParams.set("state", p.state);
    redirect(u.toString());
  };
  if (p.response_type !== "code") back("unsupported_response_type", "Only response_type=code is supported");
  if (!p.code_challenge || p.code_challenge_method !== "S256") back("invalid_request", "PKCE with S256 is required");

  const session = await getSession();
  if (!session) {
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
    redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);
  }
  const memberships = await listMemberships(session.user.id);
  const appName = client.client_name || "An application";

  return (
    <AuthCard title={`Connect ${appName} to ClientFlow`} subtitle={<>Signed in as {session.user.email}</>}>
      <div className="mb-5 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-700">
        <p className="mb-2 flex items-center gap-2 font-medium text-zinc-900">
          <ShieldCheck className="h-4 w-4 text-indigo-600" /> {appName} will be able to:
        </p>
        <ul className="ml-6 list-disc space-y-1 text-zinc-600">
          <li>View clients, onboarding projects, tasks and activity</li>
          <li>Create and update clients, projects and tasks</li>
          <li>Delete tasks (after asking you)</li>
        </ul>
      </div>
      <form className="space-y-4">
        {["client_id", "redirect_uri", "state", "code_challenge", "scope", "resource"].map((k) => (
          <input key={k} type="hidden" name={k} value={p[k] ?? ""} />
        ))}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700">Workspace</span>
          <select name="workspace_id" defaultValue={session.workspace.id} className={inputCls}>
            {memberships.map((m) => (
              <option key={m.workspace_id} value={m.workspace_id}>{m.name}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button formAction={denyOAuthAction} className={`${btn.secondary} flex-1 py-2`}>Cancel</button>
          <button formAction={approveOAuthAction} className={`${btn.primary} flex-1 py-2`}>Allow access</button>
        </div>
      </form>
      <p className="mt-4 text-xs text-zinc-400">You can disconnect at any time from Settings → Connected apps.</p>
    </AuthCard>
  );
}
