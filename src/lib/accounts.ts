import "server-only";
import { z } from "zod";
import { sql } from "./db";
import { hashPassword, randomToken, safeEqual, sha256, verifyPassword } from "./crypto";
import { ServiceError, type Ctx } from "./services";

export type Role = "owner" | "member";
export interface SessionInfo {
  sessionId: string;
  user: { id: string; name: string; email: string };
  workspace: { id: string; name: string };
  role: Role;
}

const SESSION_DAYS = 30;
const INVITE_DAYS = 7;
const ACCESS_TOKEN_SECONDS = 60 * 60; // 1 hour
const REFRESH_TOKEN_DAYS = 60;
const AUTH_CODE_SECONDS = 600;

function check<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (!r.success) throw new ServiceError("VALIDATION", r.error.issues.map((i) => i.message).join("; "));
  return r.data;
}

/* ------------------------------------------------------------- signup / login */

const signupSchema = z.object({
  name: z.string().trim().min(1, "Your name is required").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(320),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  workspaceName: z.string().trim().max(120).optional(),
  inviteToken: z.string().optional(),
  legacyPassword: z.string().optional(),
});

/** Whether there is pre-accounts data waiting to be claimed (shown on the signup page). */
export async function legacyWorkspaceClaimable(): Promise<boolean> {
  const [r] = await sql()<{ n: number }[]>`
    select count(*)::int as n from workspaces w
    where w.is_legacy and not exists (select 1 from workspace_members m where m.workspace_id = w.id)`;
  return r.n > 0;
}

export async function signup(input: z.input<typeof signupSchema>): Promise<{ userId: string; workspaceId: string }> {
  const d = check(signupSchema, input);
  const [exists] = await sql()`select 1 from users where lower(email) = ${d.email}`;
  if (exists) throw new ServiceError("CONFLICT", "An account with this email already exists. Sign in instead.");

  const invite = d.inviteToken ? await getInvite(d.inviteToken) : null;
  if (d.inviteToken && !invite) throw new ServiceError("VALIDATION", "This invite link is invalid or has expired.");
  if (!invite && !d.workspaceName) throw new ServiceError("VALIDATION", "Company / workspace name is required");

  // Claiming pre-accounts data requires the old APP_PASSWORD, so a stranger can't take it over.
  let claimLegacy = false;
  if (!invite && d.legacyPassword) {
    const legacyPw = process.env.APP_PASSWORD;
    if (!legacyPw || !safeEqual(d.legacyPassword, legacyPw)) {
      throw new ServiceError("VALIDATION", "The existing-workspace password is incorrect. Leave it empty to start a fresh workspace.");
    }
    claimLegacy = true;
  }

  const passwordHash = await hashPassword(d.password);
  return sql().begin(async (db) => {
    const [user] = await db<{ id: string }[]>`
      insert into users (email, name, password_hash) values (${d.email}, ${d.name}, ${passwordHash}) returning id`;
    let workspaceId: string;
    if (invite) {
      workspaceId = invite.workspace_id;
      await db`insert into workspace_members (workspace_id, user_id, role) values (${workspaceId}, ${user.id}, 'member')`;
    } else {
      let legacy: { id: string } | undefined;
      if (claimLegacy) {
        [legacy] = await db<{ id: string }[]>`
          select w.id from workspaces w
          where w.is_legacy and not exists (select 1 from workspace_members m where m.workspace_id = w.id)
          limit 1 for update`;
      }
      if (legacy) {
        workspaceId = legacy.id;
        await db`update workspaces set is_legacy = false, name = ${d.workspaceName!} where id = ${workspaceId}`;
      } else {
        const [w] = await db<{ id: string }[]>`insert into workspaces (name) values (${d.workspaceName!}) returning id`;
        workspaceId = w.id;
      }
      await db`insert into workspace_members (workspace_id, user_id, role) values (${workspaceId}, ${user.id}, 'owner')`;
    }
    return { userId: user.id, workspaceId };
  }) as Promise<{ userId: string; workspaceId: string }>;
}

export async function login(email: string, password: string): Promise<{ userId: string; workspaceId: string } | null> {
  const [u] = await sql()<{ id: string; password_hash: string }[]>`
    select id, password_hash from users where lower(email) = ${email.trim().toLowerCase()}`;
  // Hash anyway when the user doesn't exist, so response time doesn't reveal which emails are registered.
  const ok = u ? await verifyPassword(password, u.password_hash) : (await hashPassword(password), false);
  if (!u || !ok) return null;
  const [m] = await sql()<{ workspace_id: string }[]>`
    select workspace_id from workspace_members where user_id = ${u.id} order by created_at desc limit 1`;
  if (!m) return null;
  return { userId: u.id, workspaceId: m.workspace_id };
}

/* ------------------------------------------------------------------ sessions */

export async function createSession(userId: string, workspaceId: string): Promise<{ token: string; maxAge: number }> {
  const token = randomToken("cfs_");
  await sql()`
    insert into sessions (token_hash, user_id, workspace_id, expires_at)
    values (${sha256(token)}, ${userId}, ${workspaceId}, now() + make_interval(days => ${SESSION_DAYS}))`;
  // Opportunistic cleanup of expired rows.
  await sql()`delete from sessions where expires_at < now()`;
  return { token, maxAge: SESSION_DAYS * 86400 };
}

export async function getSessionByToken(token: string): Promise<SessionInfo | null> {
  if (!token) return null;
  const [r] = await sql()<
    { session_id: string; user_id: string; name: string; email: string; workspace_id: string; workspace_name: string; role: Role }[]
  >`
    select s.id as session_id, u.id as user_id, u.name, u.email, w.id as workspace_id, w.name as workspace_name, m.role
    from sessions s
    join users u on u.id = s.user_id
    join workspace_members m on m.user_id = s.user_id and m.workspace_id = s.workspace_id
    join workspaces w on w.id = s.workspace_id
    where s.token_hash = ${sha256(token)} and s.expires_at > now()`;
  if (!r) return null;
  return {
    sessionId: r.session_id,
    user: { id: r.user_id, name: r.name, email: r.email },
    workspace: { id: r.workspace_id, name: r.workspace_name },
    role: r.role,
  };
}

export async function deleteSession(token: string) {
  await sql()`delete from sessions where token_hash = ${sha256(token)}`;
}

export async function listMemberships(userId: string) {
  return sql()<{ workspace_id: string; name: string; role: Role }[]>`
    select m.workspace_id, w.name, m.role from workspace_members m join workspaces w on w.id = m.workspace_id
    where m.user_id = ${userId} order by w.name`;
}

export async function switchWorkspace(session: SessionInfo, workspaceId: string) {
  const [m] = await sql()`select 1 from workspace_members where user_id = ${session.user.id} and workspace_id = ${workspaceId}`;
  if (!m) throw new ServiceError("NOT_FOUND", "You are not a member of that workspace");
  await sql()`update sessions set workspace_id = ${workspaceId} where id = ${session.sessionId}`;
}

/** Service context for web requests made by a signed-in user. */
export function webCtx(s: SessionInfo): Ctx {
  return { workspaceId: s.workspace.id, userId: s.user.id, actor: s.user.name, source: "web" };
}

/* ----------------------------------------------------------------- workspace */

function requireOwner(s: SessionInfo) {
  if (s.role !== "owner") throw new ServiceError("VALIDATION", "Only workspace owners can do this");
}

export async function renameWorkspace(s: SessionInfo, name: string) {
  requireOwner(s);
  const n = check(z.string().trim().min(1, "Workspace name is required").max(120), name);
  await sql()`update workspaces set name = ${n} where id = ${s.workspace.id}`;
}

export async function listMembers(workspaceId: string) {
  return sql()<{ user_id: string; name: string; email: string; role: Role; created_at: string }[]>`
    select u.id as user_id, u.name, u.email, m.role, m.created_at
    from workspace_members m join users u on u.id = m.user_id
    where m.workspace_id = ${workspaceId} order by m.role desc, m.created_at`;
}

export async function removeMember(s: SessionInfo, userId: string) {
  requireOwner(s);
  if (userId === s.user.id) throw new ServiceError("VALIDATION", "You can't remove yourself");
  await sql().begin(async (db) => {
    await db`delete from workspace_members where workspace_id = ${s.workspace.id} and user_id = ${userId} and role <> 'owner'`;
    await db`delete from sessions where user_id = ${userId} and workspace_id = ${s.workspace.id}`;
    await db`update oauth_tokens set revoked_at = now() where user_id = ${userId} and workspace_id = ${s.workspace.id} and revoked_at is null`;
  });
}

/* ------------------------------------------------------------------- invites */

export async function createInvite(s: SessionInfo): Promise<string> {
  requireOwner(s);
  const token = randomToken("cfi_", 24);
  await sql()`
    insert into workspace_invites (workspace_id, token_hash, created_by, expires_at)
    values (${s.workspace.id}, ${sha256(token)}, ${s.user.id}, now() + make_interval(days => ${INVITE_DAYS}))`;
  return token;
}

export async function listInvites(workspaceId: string) {
  return sql()<{ id: string; created_at: string; expires_at: string; created_by_name: string | null }[]>`
    select i.id, i.created_at, i.expires_at, u.name as created_by_name
    from workspace_invites i left join users u on u.id = i.created_by
    where i.workspace_id = ${workspaceId} and i.revoked_at is null and i.expires_at > now()
    order by i.created_at desc`;
}

export async function revokeInvite(s: SessionInfo, id: string) {
  requireOwner(s);
  await sql()`update workspace_invites set revoked_at = now() where id = ${id} and workspace_id = ${s.workspace.id}`;
}

export async function getInvite(token: string) {
  if (!token?.startsWith("cfi_")) return null;
  const [r] = await sql()<{ workspace_id: string; workspace_name: string }[]>`
    select i.workspace_id, w.name as workspace_name from workspace_invites i join workspaces w on w.id = i.workspace_id
    where i.token_hash = ${sha256(token)} and i.revoked_at is null and i.expires_at > now()`;
  return r ?? null;
}

export async function acceptInvite(token: string, userId: string): Promise<string> {
  const inv = await getInvite(token);
  if (!inv) throw new ServiceError("VALIDATION", "This invite link is invalid or has expired.");
  await sql()`
    insert into workspace_members (workspace_id, user_id, role) values (${inv.workspace_id}, ${userId}, 'member')
    on conflict do nothing`;
  return inv.workspace_id;
}

/* ------------------------------------------------------------------ API keys */

export async function createApiKey(s: SessionInfo, name: string): Promise<string> {
  requireOwner(s);
  const n = check(z.string().trim().min(1, "Give the key a name").max(80), name);
  const key = randomToken("cfk_");
  await sql()`
    insert into api_keys (workspace_id, name, key_prefix, key_hash, created_by)
    values (${s.workspace.id}, ${n}, ${key.slice(0, 10)}, ${sha256(key)}, ${s.user.id})`;
  return key;
}

export async function listApiKeys(workspaceId: string) {
  return sql()<{ id: string; name: string; key_prefix: string; last_used_at: string | null; created_at: string }[]>`
    select id, name, key_prefix, last_used_at, created_at from api_keys
    where workspace_id = ${workspaceId} and revoked_at is null order by created_at desc`;
}

export async function revokeApiKey(s: SessionInfo, id: string) {
  requireOwner(s);
  await sql()`update api_keys set revoked_at = now() where id = ${id} and workspace_id = ${s.workspace.id}`;
}

/* --------------------------------------------------------------------- OAuth */

const redirectUri = z
  .string()
  .url()
  .refine((u) => {
    const p = new URL(u);
    return p.protocol === "https:" || (p.protocol === "http:" && ["localhost", "127.0.0.1"].includes(p.hostname));
  }, "redirect_uris must use https (or http on localhost)");

const registerSchema = z.object({
  redirect_uris: z.array(redirectUri).min(1).max(10),
  client_name: z.string().max(200).optional(),
  token_endpoint_auth_method: z.enum(["none", "client_secret_post", "client_secret_basic"]).optional(),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  scope: z.string().optional(),
});

export interface OAuthClient {
  client_id: string;
  client_secret_hash: string | null;
  client_name: string | null;
  redirect_uris: string[];
  token_endpoint_auth_method: string;
}

/** RFC 7591 dynamic client registration. */
export async function registerOAuthClient(body: unknown) {
  const d = check(registerSchema, body);
  const method = d.token_endpoint_auth_method ?? "client_secret_basic";
  const clientId = randomToken("cfc_", 16);
  const secret = method === "none" ? null : randomToken("cfcs_");
  await sql()`
    insert into oauth_clients (client_id, client_secret_hash, client_name, redirect_uris, token_endpoint_auth_method)
    values (${clientId}, ${secret ? sha256(secret) : null}, ${d.client_name ?? null}, ${d.redirect_uris}, ${method})`;
  return {
    client_id: clientId,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: d.client_name,
    redirect_uris: d.redirect_uris,
    token_endpoint_auth_method: method,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
  };
}

export async function getOAuthClient(clientId: string): Promise<OAuthClient | null> {
  if (!clientId) return null;
  const [c] = await sql()<OAuthClient[]>`select * from oauth_clients where client_id = ${clientId}`;
  return c ?? null;
}

export async function createAuthCode(p: {
  clientId: string;
  userId: string;
  workspaceId: string;
  redirectUri: string;
  codeChallenge: string;
  scope?: string | null;
  resource?: string | null;
}): Promise<string> {
  const [m] = await sql()`select 1 from workspace_members where user_id = ${p.userId} and workspace_id = ${p.workspaceId}`;
  if (!m) throw new ServiceError("VALIDATION", "You are not a member of that workspace");
  const code = randomToken("cfo_");
  await sql()`
    insert into oauth_codes (code_hash, client_id, user_id, workspace_id, redirect_uri, code_challenge, scope, resource, expires_at)
    values (${sha256(code)}, ${p.clientId}, ${p.userId}, ${p.workspaceId}, ${p.redirectUri}, ${p.codeChallenge},
            ${p.scope ?? null}, ${p.resource ?? null}, now() + make_interval(secs => ${AUTH_CODE_SECONDS}))`;
  return code;
}

export class OAuthError extends Error {
  constructor(
    public error: string,
    public description: string,
    public status = 400,
  ) {
    super(description);
  }
}

/** Verifies the client's credentials according to the auth method it registered with. */
export async function authenticateClient(clientId: string | undefined, clientSecret: string | undefined): Promise<OAuthClient> {
  const client = clientId ? await getOAuthClient(clientId) : null;
  if (!client) throw new OAuthError("invalid_client", "Unknown client", 401);
  if (client.token_endpoint_auth_method !== "none") {
    if (!clientSecret || !client.client_secret_hash || !safeEqual(sha256(clientSecret), client.client_secret_hash)) {
      throw new OAuthError("invalid_client", "Client authentication failed", 401);
    }
  }
  return client;
}

async function issueTokens(p: { clientId: string; userId: string; workspaceId: string; scope: string | null }) {
  const access = randomToken("cfa_");
  const refresh = randomToken("cfr_");
  await sql()`
    insert into oauth_tokens (access_hash, refresh_hash, client_id, user_id, workspace_id, scope, access_expires_at, refresh_expires_at)
    values (${sha256(access)}, ${sha256(refresh)}, ${p.clientId}, ${p.userId}, ${p.workspaceId}, ${p.scope},
            now() + make_interval(secs => ${ACCESS_TOKEN_SECONDS}), now() + make_interval(days => ${REFRESH_TOKEN_DAYS}))`;
  return {
    access_token: access,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_SECONDS,
    refresh_token: refresh,
    ...(p.scope ? { scope: p.scope } : {}),
  };
}

export async function exchangeAuthCode(client: OAuthClient, code: string, redirectUri: string, verifier: string) {
  if (!code || !verifier) throw new OAuthError("invalid_request", "code and code_verifier are required");
  const rows = await sql()<
    { client_id: string; user_id: string; workspace_id: string; redirect_uri: string; code_challenge: string; scope: string | null }[]
  >`
    update oauth_codes set used_at = now()
    where code_hash = ${sha256(code)} and used_at is null and expires_at > now()
    returning client_id, user_id, workspace_id, redirect_uri, code_challenge, scope`;
  const c = rows[0];
  if (!c) throw new OAuthError("invalid_grant", "Authorization code is invalid, expired, or already used");
  if (c.client_id !== client.client_id) throw new OAuthError("invalid_grant", "Code was issued to a different client");
  if (redirectUri && c.redirect_uri !== redirectUri) throw new OAuthError("invalid_grant", "redirect_uri does not match");
  const { createHash } = await import("node:crypto");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  if (!safeEqual(challenge, c.code_challenge)) throw new OAuthError("invalid_grant", "PKCE verification failed");
  return issueTokens({ clientId: client.client_id, userId: c.user_id, workspaceId: c.workspace_id, scope: c.scope });
}

export async function refreshAccessToken(client: OAuthClient, refreshToken: string) {
  if (!refreshToken) throw new OAuthError("invalid_request", "refresh_token is required");
  // Rotation: the old token pair is revoked as the new one is issued.
  const rows = await sql()<{ client_id: string; user_id: string; workspace_id: string; scope: string | null }[]>`
    update oauth_tokens set revoked_at = now()
    where refresh_hash = ${sha256(refreshToken)} and revoked_at is null and refresh_expires_at > now()
    returning client_id, user_id, workspace_id, scope`;
  const t = rows[0];
  if (!t || t.client_id !== client.client_id) throw new OAuthError("invalid_grant", "Refresh token is invalid or expired");
  const [m] = await sql()`select 1 from workspace_members where user_id = ${t.user_id} and workspace_id = ${t.workspace_id}`;
  if (!m) throw new OAuthError("invalid_grant", "User no longer has access to this workspace");
  return issueTokens({ clientId: client.client_id, userId: t.user_id, workspaceId: t.workspace_id, scope: t.scope });
}

/** Resolves an MCP bearer credential (OAuth access token or workspace API key) to a service context. */
export async function authenticateMcpCredential(credential: string): Promise<Ctx | null> {
  if (!credential) return null;
  const h = sha256(credential);
  if (credential.startsWith("cfa_")) {
    const [t] = await sql()<{ id: string; workspace_id: string; user_id: string; name: string }[]>`
      select t.id, t.workspace_id, t.user_id, u.name from oauth_tokens t
      join users u on u.id = t.user_id
      join workspace_members m on m.user_id = t.user_id and m.workspace_id = t.workspace_id
      where t.access_hash = ${h} and t.revoked_at is null and t.access_expires_at > now()`;
    if (!t) return null;
    await sql()`update oauth_tokens set last_used_at = now() where id = ${t.id}`;
    return { workspaceId: t.workspace_id, userId: t.user_id, actor: `Claude (${t.name})`, source: "mcp" };
  }
  if (credential.startsWith("cfk_")) {
    const [k] = await sql()<{ id: string; workspace_id: string; name: string }[]>`
      select id, workspace_id, name from api_keys where key_hash = ${h} and revoked_at is null`;
    if (!k) return null;
    await sql()`update api_keys set last_used_at = now() where id = ${k.id}`;
    return { workspaceId: k.workspace_id, userId: null, actor: `API key "${k.name}"`, source: "mcp" };
  }
  return null;
}

export async function listConnections(workspaceId: string) {
  return sql()<{ id: string; client_name: string | null; user_name: string; created_at: string; last_used_at: string | null }[]>`
    select distinct on (t.client_id, t.user_id) t.id, c.client_name, u.name as user_name, t.created_at, t.last_used_at
    from oauth_tokens t join oauth_clients c on c.client_id = t.client_id join users u on u.id = t.user_id
    where t.workspace_id = ${workspaceId} and t.revoked_at is null and t.refresh_expires_at > now()
    order by t.client_id, t.user_id, t.created_at desc`;
}

/** Disconnects an app: revokes every token that client holds for that user in this workspace. */
export async function revokeConnection(s: SessionInfo, tokenId: string) {
  const [t] = await sql()<{ client_id: string; user_id: string }[]>`
    select client_id, user_id from oauth_tokens where id = ${tokenId} and workspace_id = ${s.workspace.id}`;
  if (!t) return;
  if (s.role !== "owner" && t.user_id !== s.user.id) throw new ServiceError("VALIDATION", "Only owners can disconnect other members' apps");
  await sql()`
    update oauth_tokens set revoked_at = now()
    where client_id = ${t.client_id} and user_id = ${t.user_id} and workspace_id = ${s.workspace.id} and revoked_at is null`;
}
