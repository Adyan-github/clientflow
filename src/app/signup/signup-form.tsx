"use client";

import { useActionState, useState } from "react";
import { signupAction } from "@/app/actions";
import { FormError, Submit } from "@/components/forms";
import { Field, inputCls } from "@/components/ui";

export function SignupForm({ next, invite, claimable }: { next?: string; invite?: string; claimable: boolean }) {
  const [state, action] = useActionState(signupAction, undefined);
  const [claim, setClaim] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="invite" value={invite ?? ""} />
      <Field label="Your name" name="name">
        <input id="name" name="name" required autoFocus autoComplete="name" className={inputCls} />
      </Field>
      <Field label="Work email" name="email">
        <input id="email" name="email" type="email" required autoComplete="email" className={inputCls} />
      </Field>
      <Field label="Password" name="password" hint="At least 8 characters">
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
      </Field>
      {!invite && (
        <Field label="Company / workspace name" name="workspace_name">
          <input id="workspace_name" name="workspace_name" required className={inputCls} placeholder="Acme Agency" />
        </Field>
      )}
      {claimable && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
          <label className="flex items-start gap-2 text-amber-900">
            <input type="checkbox" className="mt-0.5" checked={claim} onChange={(e) => setClaim(e.target.checked)} />
            <span>Keep the data from before accounts existed (requires the old dashboard password).</span>
          </label>
          {claim && (
            <input name="legacy_password" type="password" required placeholder="Old dashboard password" className={`${inputCls} mt-2`} />
          )}
        </div>
      )}
      <Submit className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
        {invite ? "Create account & join" : "Create account"}
      </Submit>
    </form>
  );
}
