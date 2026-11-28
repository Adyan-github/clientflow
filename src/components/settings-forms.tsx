"use client";

import { useActionState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { createApiKeyAction, createInviteAction, renameWorkspaceAction, type FormState } from "@/app/actions";
import { FormError, Submit } from "./forms";
import { btn, inputCls } from "./ui";
import { CopyField } from "./copy-button";

function Secret({ state, label, transform }: { state: FormState; label: string; transform?: (s: string) => string }) {
  if (!state?.secret) return null;
  return (
    <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 p-3">
      <p className="mb-2 text-xs font-medium text-emerald-800">{label} Copy it now — it won&apos;t be shown again.</p>
      <CopyField value={transform ? transform(state.secret) : state.secret} />
    </div>
  );
}

export function RenameWorkspaceForm({ name, canEdit }: { name: string; canEdit: boolean }) {
  const [state, action] = useActionState(renameWorkspaceAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-start gap-2">
      <input name="name" defaultValue={name} disabled={!canEdit} required className={`${inputCls} max-w-sm`} />
      {canEdit && <Submit className={btn.secondary}>Save</Submit>}
      {state?.ok && <span className="self-center text-xs text-emerald-600">Saved</span>}
      <div className="w-full"><FormError state={state} /></div>
    </form>
  );
}

export function CreateInviteForm({ baseUrl }: { baseUrl: string }) {
  const [state, action] = useActionState(createInviteAction, undefined);
  return (
    <form action={action}>
      <FormError state={state} />
      <Submit className={btn.secondary}>Create invite link</Submit>
      <Secret state={state} label="Invite link created (valid 7 days). Share it with your teammate." transform={(t) => `${baseUrl}/invite/${t}`} />
    </form>
  );
}

export function CreateApiKeyForm() {
  const [state, action] = useActionState(createApiKeyAction, undefined);
  return (
    <form action={action}>
      <FormError state={state} />
      <div className="flex flex-wrap gap-2">
        <input name="name" required placeholder="Key name, e.g. Claude Code" className={`${inputCls} max-w-xs`} />
        <Submit className={btn.secondary}>Create API key</Submit>
      </div>
      <Secret state={state} label="API key created." />
    </form>
  );
}

export function ActionButton({ action, label, confirmText }: { action: () => Promise<void>; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => confirm(confirmText) && start(() => action())}
      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {pending && <Loader2 className="h-3 w-3 animate-spin" />}
      {label}
    </button>
  );
}
