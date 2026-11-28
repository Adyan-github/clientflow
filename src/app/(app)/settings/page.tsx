import { headers } from "next/headers";
import { requireSession } from "@/lib/session";
import { listApiKeys, listConnections, listInvites, listMembers } from "@/lib/accounts";
import { baseUrlFrom } from "@/lib/url";
import { Card, PageHeader, fmtDate, timeAgo } from "@/components/ui";
import { ActionButton, CreateApiKeyForm, CreateInviteForm, RenameWorkspaceForm } from "@/components/settings-forms";
import { removeMemberAction, revokeApiKeyAction, revokeConnectionAction, revokeInviteAction } from "@/app/actions";

export const metadata = { title: "Settings" };

function Row({ children }: { children: React.ReactNode }) {
  return <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">{children}</li>;
}

export default async function SettingsPage() {
  const s = await requireSession();
  const owner = s.role === "owner";
  const w = s.workspace.id;
  const [members, invites, keys, connections] = await Promise.all([listMembers(w), listInvites(w), listApiKeys(w), listConnections(w)]);
  const baseUrl = baseUrlFrom(await headers());

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" description={`Workspace settings for ${s.workspace.name}. You are ${owner ? "an owner" : "a member"}.`} />

      <Card title="Workspace">
        <div className="p-4">
          <RenameWorkspaceForm name={s.workspace.name} canEdit={owner} />
        </div>
      </Card>

      <Card title={`Team (${members.length})`}>
        <ul className="divide-y divide-zinc-100">
          {members.map((m) => (
            <Row key={m.user_id}>
              <div>
                <p className="font-medium text-zinc-900">
                  {m.name} {m.user_id === s.user.id && <span className="text-xs font-normal text-zinc-400">(you)</span>}
                </p>
                <p className="text-xs text-zinc-500">{m.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs capitalize text-zinc-600">{m.role}</span>
                {owner && m.role !== "owner" && (
                  <ActionButton action={removeMemberAction.bind(null, m.user_id)} label="Remove" confirmText={`Remove ${m.name} from this workspace?`} />
                )}
              </div>
            </Row>
          ))}
        </ul>
        {owner && (
          <div className="border-t border-zinc-100 p-4">
            <p className="mb-3 text-sm text-zinc-500">Invite teammates with a link. Anyone with the link can join this workspace for 7 days.</p>
            <CreateInviteForm baseUrl={baseUrl} />
            {invites.length > 0 && (
              <ul className="mt-4 divide-y divide-zinc-100 rounded-md border border-zinc-200">
                {invites.map((i) => (
                  <Row key={i.id}>
                    <span className="text-zinc-600">
                      Invite link created {timeAgo(i.created_at)}{i.created_by_name ? ` by ${i.created_by_name}` : ""} · expires {fmtDate(i.expires_at)}
                    </span>
                    <ActionButton action={revokeInviteAction.bind(null, i.id)} label="Revoke" confirmText="Revoke this invite link?" />
                  </Row>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <Card title="Connected apps">
        {connections.length === 0 ? (
          <p className="p-4 text-sm text-zinc-500">No apps connected yet. Add ClientFlow as a connector in Claude — see Connect Claude.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {connections.map((c) => (
              <Row key={c.id}>
                <div>
                  <p className="font-medium text-zinc-900">{c.client_name ?? "OAuth app"}</p>
                  <p className="text-xs text-zinc-500">
                    Authorized by {c.user_name} · {c.last_used_at ? `last used ${timeAgo(c.last_used_at)}` : `connected ${timeAgo(c.created_at)}`}
                  </p>
                </div>
                <ActionButton action={revokeConnectionAction.bind(null, c.id)} label="Disconnect" confirmText="Disconnect this app? It will need to be authorized again." />
              </Row>
            ))}
          </ul>
        )}
      </Card>

      <Card title="API keys">
        <div className="p-4">
          <p className="mb-3 text-sm text-zinc-500">
            For MCP clients that don&apos;t support sign-in (e.g. scripts or Claude Code with a header). Claude.ai should use sign-in instead.
          </p>
          {owner ? <CreateApiKeyForm /> : <p className="text-sm text-zinc-400">Only owners can create API keys.</p>}
        </div>
        {keys.length > 0 && (
          <ul className="divide-y divide-zinc-100 border-t border-zinc-100">
            {keys.map((k) => (
              <Row key={k.id}>
                <div>
                  <p className="font-medium text-zinc-900">{k.name}</p>
                  <p className="font-mono text-xs text-zinc-500">
                    {k.key_prefix}… · {k.last_used_at ? `last used ${timeAgo(k.last_used_at)}` : "never used"}
                  </p>
                </div>
                {owner && <ActionButton action={revokeApiKeyAction.bind(null, k.id)} label="Revoke" confirmText={`Revoke key "${k.name}"? Anything using it will stop working.`} />}
              </Row>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
