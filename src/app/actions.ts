"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import * as svc from "@/lib/services";
import { SESSION_COOKIE, safeEqual, sessionToken } from "@/lib/auth";

export type FormState = { error?: string; ok?: boolean } | undefined;

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : undefined;
};

function fail(e: unknown): FormState {
  if (e instanceof svc.ServiceError) return { error: e.message };
  console.error(e);
  return { error: "Something went wrong saving your changes. Please try again." };
}

function refresh() {
  revalidatePath("/", "layout");
}

/* -------------------------------------------------------------- auth */

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const expected = await sessionToken();
  const pw = str(fd, "password") ?? "";
  if (!expected || !safeEqual(pw, process.env.APP_PASSWORD ?? "")) return { error: "Incorrect password." };
  (await cookies()).set(SESSION_COOKIE, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  const next = str(fd, "next");
  redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logoutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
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
    const f = clientFields(fd);
    const c = await svc.createClient({ ...f, company_name: f.company_name ?? "", contact_person: f.contact_person ?? "", email: f.email ?? "" }, "web");
    id = c.id;
    const projectName = str(fd, "project_name")?.trim();
    if (projectName) await svc.createProject({ client_id: c.id, name: projectName }, "web");
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/clients/${id}`);
}

export async function updateClientAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateClient(id, clientFields(fd), "web");
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/clients/${id}`);
}

export async function deleteClientAction(id: string) {
  await svc.deleteClient(id, "web");
  refresh();
  redirect("/clients");
}

/* ---------------------------------------------------------- projects */

export async function createProjectAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const p = await svc.createProject(
      {
        client_id: str(fd, "client_id") ?? "",
        name: str(fd, "name") ?? "",
        description: str(fd, "description"),
        start_date: str(fd, "start_date"),
        expected_completion_date: str(fd, "expected_completion_date"),
      },
      "web",
    );
    id = p.id;
  } catch (e) {
    return fail(e);
  }
  refresh();
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateProject(
      id,
      {
        name: str(fd, "name"),
        description: str(fd, "description"),
        status: str(fd, "status") as svc.Project["status"] | undefined,
        start_date: str(fd, "start_date"),
        expected_completion_date: str(fd, "expected_completion_date"),
      },
      "web",
    );
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function setProjectStatusAction(id: string, status: svc.Project["status"]): Promise<FormState> {
  try {
    await svc.updateProject(id, { status }, "web");
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteProjectAction(id: string, clientId: string) {
  await svc.deleteProject(id, "web");
  refresh();
  redirect(`/clients/${clientId}`);
}

/* ------------------------------------------------------------- tasks */

export async function createTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.createTask(
      {
        client_id: str(fd, "client_id") ?? "",
        project_id: str(fd, "project_id"),
        title: str(fd, "title") ?? "",
        description: str(fd, "description"),
        priority: (str(fd, "priority") || "medium") as svc.Task["priority"],
        due_date: str(fd, "due_date"),
      },
      "web",
    );
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function updateTaskAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try {
    await svc.updateTask(
      id,
      {
        title: str(fd, "title"),
        description: str(fd, "description"),
        notes: str(fd, "notes"),
        priority: str(fd, "priority") as svc.Task["priority"] | undefined,
        status: str(fd, "status") as svc.Task["status"] | undefined,
        due_date: str(fd, "due_date"),
      },
      "web",
    );
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function setTaskStatusAction(id: string, status: svc.Task["status"]): Promise<FormState> {
  try {
    await svc.updateTask(id, { status }, "web");
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function deleteTaskAction(id: string): Promise<FormState> {
  try {
    await svc.deleteTask(id, "web");
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}
