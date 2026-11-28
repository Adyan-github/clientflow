"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";
import { FormError, Submit } from "@/components/forms";
import { Field, inputCls } from "@/components/ui";

export function LoginForm({ next, invite }: { next?: string; invite?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="invite" value={invite ?? ""} />
      <Field label="Email" name="email">
        <input id="email" name="email" type="email" required autoFocus autoComplete="email" className={inputCls} />
      </Field>
      <Field label="Password" name="password">
        <input id="password" name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </Field>
      <Submit className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
        Sign in
      </Submit>
    </form>
  );
}
