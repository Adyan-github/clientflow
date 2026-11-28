"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";
import { FormError, Submit } from "@/components/forms";
import { inputCls } from "@/components/ui";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input name="password" type="password" required autoFocus placeholder="Password" className={inputCls} />
      <Submit className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
        Sign in
      </Submit>
    </form>
  );
}
