"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import * as svc from "@/lib/services";
import * as acc from "@/lib/accounts";
import { SESSION_COOKIE } from "@/lib/auth";
import { getSession, requireCtx, requireSession, safeNext, setSessionCookie } from "@/lib/session";

export type FormState = { error?: string; ok?: boolean; secret?: string } | undefined;

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : undefined;
};

function fail(e: unknown): FormState {
  if (e instanceof svc.ServiceError) return { error: e.message };
  console.error(e);
  return { error: "Something went wrong. Please try again." };
}

function refresh() {
  revalidatePath("/", "layout");
}

/* -------------------------------------------------------------- auth */

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  let r: Awaited<ReturnType<typeof acc.login>>;
  try {
    r = await acc.login(str(fd, "email") ?? "", str(fd, "password") ?? "");
  } catch (e) {
    return fail(e);
  }
  if (!r) return { error: "Incorrect email or password." };
  const next = safeNext(str(fd, "next"));
  const invite = str(fd, "invite");
  let workspaceId = r.workspaceId;
  if (invite) {
    try {
      workspaceId = await acc.acceptInvite(invite, r.userId);
    } catch (e) {
      return fail(e);
    }
  }
  const s = await acc.createSession(r.userId, workspaceId);
  await setSessionCookie(s.token, s.maxAge);
  redirect(invite ? "/" : next);
}

export async function signupAction(_: FormState, fd: FormData): Promise<FormState> {
  let r: { userId: string; workspaceId: string };
  try {
    r = await acc.signup({
      name: str(fd, "name") ?? "",
      email: str(fd, "email") ?? "",
      password: str(fd, "password") ?? "",
      workspaceName: str(fd, "workspace_name") || undefined,
      inviteToken: str(fd, "invite") || undefined,
      legacyPassword: str(fd, "legacy_password") || undefined,
    });
  } catch (e) {
    return fail(e);
  }
  const s = await acc.createSession(r.userId, r.workspaceId);
  await setSessionCookie(s.token, s.maxAge);
  redirect(safeNext(str(fd, "next")));
}

export async function logoutAction() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await acc.deleteSession(token);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function acceptInviteAction(token: string) {
  const s = await requireSession();
  const workspaceId = await acc.acceptInvite(token, s.user.id);
  await acc.switchWorkspace(s, workspaceId);
  refresh();
  redirect("/");
}

export async function switchWorkspaceAction(fd: FormData) {
  const s = await requireSession();
  const id = str(fd, "workspace_id");
  if (id) await acc.switchWorkspace(s, id);
  refresh();
  redirect("/");
}

/* ---------------------------------------------------------- settings */

export async function renameWorkspaceAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    await acc.renameWorkspace(await requireSession(), str(fd, "name") ?? "");
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function createInviteAction(): Promise<FormState> {
  try {
    const token = await acc.createInvite(await requireSession());
    refresh();
    return { ok: true, secret: token };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeInviteAction(id: string) {
  await acc.revokeInvite(await requireSession(), id);
  refresh();
}

export async function createApiKeyAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const key = await acc.createApiKey(await requireSession(), str(fd, "name") ?? "");
    refresh();
    return { ok: true, secret: key };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeApiKeyAction(id: string) {
  await acc.revokeApiKey(await requireSession(), id);
  refresh();
}

export async function removeMemberAction(userId: string) {
  await acc.removeMember(await requireSession(), userId);
  refresh();
}

export async function revokeConnectionAction(tokenId: string) {
  await acc.revokeConnection(await requireSession(), tokenId);
  refresh();
}

/* ------------------------------------------------------------- OAuth */

/** Consent screen "Allow": issues a one-time authorization code and returns to the client (e.g. Claude). */
export async function approveOAuthAction(fd: FormData) {
  const s = await getSession();
  if (!s) redirect("/login");
  const clientId = str(fd, "client_id") ?? "";
  const redirectUri = str(fd, "redirect_uri") ?? "";
  const client = await acc.getOAuthClient(clientId);
  if (!client || !client.redirect_uris.includes(redirectUri)) throw new Error("Invalid OAuth client or redirect URI");
  const code = await acc.createAuthCode({
    clientId,
    userId: s.user.id,
    workspaceId: str(fd, "workspace_id") || s.workspace.id,
    redirectUri,
    codeChallenge: str(fd, "code_challenge") ?? "",
    scope: str(fd, "scope") || null,
    resource: str(fd, "resource") || null,
  });
  const url = new URL(redirectUri);
  url.searchParams.set("code", code);
  const state = str(fd, "state");
  if (state) url.searchParams.set("state", state);
  redirect(url.toString());
}

export async function denyOAuthAction(fd: FormData) {
  const clientId = str(fd, "client_id") ?? "";
  const redirectUri = str(fd, "redirect_uri") ?? "";
  const client = await acc.getOAuthClient(clientId);
  if (!client || !client.redirect_uris.includes(redirectUri)) redirect("/");
  const url = new URL(redirectUri);
  url.searchParams.set("error", "access_denied");
  const state = str(fd, "state");
  if (state) url.searchParams.set("state", state);
  redirect(url.toString());
}

/* ----------------------------------------------------------- clients */

function clientFields(fd: FormData) {
  return {
    company_name: str(fd, "company_name"),
    contact_person: str(fd, "contact_person"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    industry: str(fd, "industry"),
    start_date: str(fd, "start_date"),
    expected_completion_date: str(fd, "expected_completion_date"),
    status: str(fd, "status") as svc.Client["status"] | undefined,
    notes: str(fd, "notes"),
  };
}

export async function createClientAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const ctx = await requireCtx();
    const f = clientFields(fd);
    const c = await svc.createClient(ctx, { ...f, company_name: f.company_name ?? "", contact_person: f.contact_person ?? "", email: f.email ?? "" });
    id = c.id;
    const projectName = str(fd, "project_name")?.trim();
    if (projectName) await svc.createProject(ctx, { client_id: c.id, name: projectName });
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/clients/${id}`);
}

export async function updateClientAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateClient(await requireCtx(), id, clientFields(fd));
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/clients/${id}`);
}

export async function deleteClientAction(id: string) {
  await svc.deleteClient(await requireCtx(), id);
  refresh();
  redirect("/clients");
}

/* ---------------------------------------------------------- projects */

export async function createProjectAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const p = await svc.createProject(await requireCtx(), {
      client_id: str(fd, "client_id") ?? "",
      name: str(fd, "name") ?? "",
      description: str(fd, "description"),
      start_date: str(fd, "start_date"),
      expected_completion_date: str(fd, "expected_completion_date"),
    });
    id = p.id;
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateProject(await requireCtx(), id, {
      name: str(fd, "name"),
      description: str(fd, "description"),
      status: str(fd, "status") as svc.Project["status"] | undefined,
      start_date: str(fd, "start_date"),
      expected_completion_date: str(fd, "expected_completion_date"),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function setProjectStatusAction(id: string, status: svc.Project["status"]): Promise<FormState> {
  try {
    await svc.updateProject(await requireCtx(), id, { status });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteProjectAction(id: string, clientId: string) {
  await svc.deleteProject(await requireCtx(), id);
  refresh();
  redirect(`/clients/${clientId}`);
}

/* ------------------------------------------------------------- tasks */

export async function createTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.createTask(await requireCtx(), {
      client_id: str(fd, "client_id") ?? "",
      project_id: str(fd, "project_id"),
      title: str(fd, "title") ?? "",
      description: str(fd, "description"),
      priority: (str(fd, "priority") || "medium") as svc.Task["priority"],
      due_date: str(fd, "due_date"),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function updateTaskAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateTask(await requireCtx(), id, {
      title: str(fd, "title"),
      description: str(fd, "description"),
      notes: str(fd, "notes"),
      priority: str(fd, "priority") as svc.Task["priority"] | undefined,
      status: str(fd, "status") as svc.Task["status"] | undefined,
      due_date: str(fd, "due_date"),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function setTaskStatusAction(id: string, status: svc.Task["status"]): Promise<FormState> {
  try {
    await svc.updateTask(await requireCtx(), id, { status });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteTaskAction(id: string): Promise<FormState> {
  try {
    await svc.deleteTask(await requireCtx(), id);
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}
