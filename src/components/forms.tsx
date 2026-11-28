"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Loader2, Trash2, Plus, Pencil } from "lucide-react";
import clsx from "clsx";
import {
  type FormState,
  createClientAction,
  updateClientAction,
  createProjectAction,
  updateProjectAction,
  setProjectStatusAction,
  createTaskAction,
  updateTaskAction,
  setTaskStatusAction,
  deleteTaskAction,
} from "@/app/actions";
import { btn, inputCls, selectCls, Field } from "./ui";
import { CLIENT_STATUSES, PROJECT_STATUSES, TASK_STATUSES, PRIORITIES, label } from "@/lib/validation";
import type { Client, Project, Task } from "@/lib/services";

export function Submit({ children, className = btn.primary }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function FormError({ state }: { state: FormState }) {
  if (!state?.error) return null;
  return <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>;
}

function Options({ values }: { values: readonly string[] }) {
  return (
    <>
      {values.map((v) => (
        <option key={v} value={v}>
          {label(v)}
        </option>
      ))}
    </>
  );
}

/* ------------------------------------------------------------ client */

export function ClientForm({ client }: { client?: Client }) {
  const action = client ? updateClientAction.bind(null, client.id) : createClientAction;
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      <FormError state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name *" name="company_name">
          <input id="company_name" name="company_name" required defaultValue={client?.company_name} className={inputCls} placeholder="Acme Technologies" />
        </Field>
        <Field label="Industry" name="industry">
          <input id="industry" name="industry" defaultValue={client?.industry ?? ""} className={inputCls} placeholder="SaaS, Retail, Healthcare…" />
        </Field>
        <Field label="Contact person *" name="contact_person">
          <input id="contact_person" name="contact_person" required defaultValue={client?.contact_person} className={inputCls} placeholder="John Smith" />
        </Field>
        <Field label="Email *" name="email">
          <input id="email" name="email" type="email" required defaultValue={client?.email} className={inputCls} placeholder="john@acme.com" />
        </Field>
        <Field label="Phone" name="phone">
          <input id="phone" name="phone" defaultValue={client?.phone ?? ""} className={inputCls} placeholder="+91 98765 43210" />
        </Field>
        <Field label="Status" name="status">
          <select id="status" name="status" defaultValue={client?.status ?? "not_started"} className={inputCls}>
            <Options values={CLIENT_STATUSES} />
          </select>
        </Field>
        <Field label="Onboarding start date" name="start_date">
          <input id="start_date" name="start_date" type="date" defaultValue={client?.start_date ?? ""} className={inputCls} />
        </Field>
        <Field label="Expected completion date" name="expected_completion_date">
          <input id="expected_completion_date" name="expected_completion_date" type="date" defaultValue={client?.expected_completion_date ?? ""} className={inputCls} />
        </Field>
      </div>
      {!client && (
        <Field label="Onboarding project name" name="project_name" hint="Optional — creates the client's onboarding project right away.">
          <input id="project_name" name="project_name" className={inputCls} placeholder="e.g. Acme Technologies Onboarding" />
        </Field>
      )}
      <Field label="Notes" name="notes">
        <textarea id="notes" name="notes" rows={4} defaultValue={client?.notes ?? ""} className={inputCls} placeholder="Requirements, context, key stakeholders…" />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => history.back()} className={btn.secondary}>
          Cancel
        </button>
        <Submit>{client ? "Save changes" : "Create client"}</Submit>
      </div>
    </form>
  );
}

/* ----------------------------------------------------------- project */

export function NewProjectForm({ clients, defaultClientId }: { clients: Pick<Client, "id" | "company_name">[]; defaultClientId?: string }) {
  const [state, formAction] = useActionState(createProjectAction, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <FormError state={state} />
      <Field label="Client *" name="client_id">
        <select id="client_id" name="client_id" required defaultValue={defaultClientId ?? ""} className={inputCls}>
          <option value="" disabled>
            Select a client…
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.company_name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Project name *" name="name">
        <input id="name" name="name" required className={inputCls} placeholder="Standard onboarding" />
      </Field>
      <Field label="Description" name="description">
        <textarea id="description" name="description" rows={3} className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" name="start_date" hint="Defaults to the client's start date">
          <input id="start_date" name="start_date" type="date" className={inputCls} />
        </Field>
        <Field label="Expected completion" name="expected_completion_date">
          <input id="expected_completion_date" name="expected_completion_date" type="date" className={inputCls} />
        </Field>
      </div>
      <div className="flex justify-end">
        <Submit>Create project</Submit>
      </div>
    </form>
  );
}

export function ProjectEditForm({ project, onDone }: { project: Project; onDone?: () => void }) {
  const [state, formAction] = useActionState(updateProjectAction.bind(null, project.id), undefined);
  useEffect(() => {
    if (state?.ok) onDone?.();
  }, [state, onDone]);
  return (
    <form action={formAction} className="space-y-4">
      <FormError state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" name="name">
          <input id="name" name="name" required defaultValue={project.name} className={inputCls} />
        </Field>
        <Field label="Status" name="status">
          <select id="status" name="status" defaultValue={project.status} className={inputCls}>
            <Options values={PROJECT_STATUSES} />
          </select>
        </Field>
        <Field label="Start date" name="start_date">
          <input id="start_date" name="start_date" type="date" defaultValue={project.start_date ?? ""} className={inputCls} />
        </Field>
        <Field label="Expected completion" name="expected_completion_date">
          <input id="expected_completion_date" name="expected_completion_date" type="date" defaultValue={project.expected_completion_date ?? ""} className={inputCls} />
        </Field>
      </div>
      <Field label="Description" name="description">
        <textarea id="description" name="description" rows={3} defaultValue={project.description ?? ""} className={inputCls} />
      </Field>
      <div className="flex justify-end gap-2">
        {onDone && (
          <button type="button" onClick={onDone} className={btn.secondary}>
            Cancel
          </button>
        )}
        <Submit>Save project</Submit>
      </div>
    </form>
  );
}

export function ProjectEditToggle({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className={btn.secondary}>
        <Pencil className="h-3.5 w-3.5" /> Edit project
      </button>
    );
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-zinc-900/30 p-4 pt-20" onClick={() => setOpen(false)}>
      <div className="w-full max-w-xl rounded-lg border border-zinc-200 bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-base font-semibold">Edit project</h2>
        <ProjectEditForm project={project} onDone={() => setOpen(false)} />
      </div>
    </div>
  );
}

export function ProjectStatusSelect({ id, status }: { id: string; status: Project["status"] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <span className="inline-flex items-center gap-2">
      <select
        aria-label="Project status"
        defaultValue={status}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value as Project["status"];
          start(async () => {
            const r = await setProjectStatusAction(id, v);
            setErr(r?.error);
          });
        }}
        className={clsx(selectCls, "py-1 text-xs")}
      >
        <Options values={PROJECT_STATUSES} />
      </select>
      {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />}
      {err && <span className="text-xs text-red-600">{err}</span>}
    </span>
  );
}

/* -------------------------------------------------------------- task */

export function NewTaskForm({ clientId, projectId }: { clientId: string; projectId?: string }) {
  const [state, formAction] = useActionState(createTaskAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className={btn.secondary}>
        <Plus className="h-3.5 w-3.5" /> Add task
      </button>
    );
  return (
    <form ref={ref} action={formAction} className="w-full space-y-3 rounded-md border border-zinc-200 bg-zinc-50 p-3">
      <input type="hidden" name="client_id" value={clientId} />
      {projectId && <input type="hidden" name="project_id" value={projectId} />}
      <FormError state={state} />
      <input name="title" required autoFocus placeholder="Task title" className={inputCls} />
      <textarea name="description" rows={2} placeholder="Description (optional)" className={inputCls} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Priority">
          <select name="priority" defaultValue="medium" className={clsx(selectCls, "w-32")}>
            <Options values={PRIORITIES} />
          </select>
        </Field>
        <Field label="Due date">
          <input name="due_date" type="date" className={clsx(selectCls, "w-40")} />
        </Field>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => setOpen(false)} className={btn.secondary}>
            Done
          </button>
          <Submit>Add task</Submit>
        </div>
      </div>
    </form>
  );
}

export function TaskStatusSelect({ id, status }: { id: string; status: Task["status"] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const color: Record<string, string> = {
    not_started: "text-zinc-600",
    in_progress: "text-blue-700 bg-blue-50 border-blue-200",
    completed: "text-emerald-700 bg-emerald-50 border-emerald-200",
    blocked: "text-red-700 bg-red-50 border-red-200",
  };
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label="Task status"
        value={status}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value as Task["status"];
          start(async () => {
            const r = await setTaskStatusAction(id, v);
            setErr(r?.error);
          });
        }}
        className={clsx("rounded-md border border-zinc-200 bg-white px-1.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20", color[status])}
      >
        <Options values={TASK_STATUSES} />
      </select>
      {pending && <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />}
      {err && <span className="text-xs text-red-600">{err}</span>}
    </span>
  );
}

export function TaskCheckbox({ id, status }: { id: string; status: Task["status"] }) {
  const [pending, start] = useTransition();
  const done = status === "completed";
  return (
    <button
      aria-label={done ? "Mark as not completed" : "Mark as completed"}
      disabled={pending}
      onClick={() => start(async () => void (await setTaskStatusAction(id, done ? "in_progress" : "completed")))}
      className={clsx(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
        done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 hover:border-indigo-500",
        pending && "opacity-50",
      )}
    >
      {done && (
        <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}>
          <path d="M2.5 6l2.5 2.5 4.5-5" />
        </svg>
      )}
    </button>
  );
}

export function TaskEditForm({ task, backHref }: { task: Task; backHref: string }) {
  const [state, formAction] = useActionState(updateTaskAction.bind(null, task.id), undefined);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.push(backHref);
  }, [state, router, backHref]);
  return (
    <form action={formAction} className="space-y-4">
      <FormError state={state} />
      <Field label="Title" name="title">
        <input id="title" name="title" required defaultValue={task.title} className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Status" name="status">
          <select id="status" name="status" defaultValue={task.status} className={inputCls}>
            <Options values={TASK_STATUSES} />
          </select>
        </Field>
        <Field label="Priority" name="priority">
          <select id="priority" name="priority" defaultValue={task.priority} className={inputCls}>
            <Options values={PRIORITIES} />
          </select>
        </Field>
        <Field label="Due date" name="due_date">
          <input id="due_date" name="due_date" type="date" defaultValue={task.due_date ?? ""} className={inputCls} />
        </Field>
      </div>
      <Field label="Description" name="description">
        <textarea id="description" name="description" rows={4} defaultValue={task.description ?? ""} className={inputCls} />
      </Field>
      <Field label="Notes" name="notes">
        <textarea id="notes" name="notes" rows={3} defaultValue={task.notes ?? ""} className={inputCls} />
      </Field>
      <div className="flex items-center justify-between gap-2">
        <DeleteTaskButton id={task.id} redirectTo={backHref} withLabel />
        <div className="flex gap-2">
          <button type="button" onClick={() => router.push(backHref)} className={btn.secondary}>
            Cancel
          </button>
          <Submit>Save task</Submit>
        </div>
      </div>
    </form>
  );
}

export function DeleteTaskButton({ id, redirectTo, withLabel }: { id: string; redirectTo?: string; withLabel?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label="Delete task"
      onClick={() => {
        if (!confirm("Delete this task? This cannot be undone.")) return;
        start(async () => {
          await deleteTaskAction(id);
          if (redirectTo) router.push(redirectTo);
        });
      }}
      className={withLabel ? btn.danger : "rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
      {withLabel && "Delete task"}
    </button>
  );
}

export function ConfirmDeleteButton({ action, label: text, confirmText }: { action: () => Promise<void>; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(confirmText)) start(() => action());
      }}
      className={btn.danger}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
      {text}
    </button>
  );
}

/* ----------------------------------------------------------- filters */

export function FilterSelect({ name, value, options, placeholder }: { name: string; value?: string; options: { value: string; label: string }[]; placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <select
      aria-label={placeholder}
      value={value ?? ""}
      onChange={(e) => {
        const p = new URLSearchParams(params.toString());
        if (e.target.value) p.set(name, e.target.value);
        else p.delete(name);
        router.push(`${pathname}${p.toString() ? `?${p}` : ""}`);
      }}
      className={clsx(selectCls, "min-w-36", value && "border-indigo-300 bg-indigo-50/50")}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
