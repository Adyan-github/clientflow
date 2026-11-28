import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { btn } from "@/components/ui";
import { getInvite } from "@/lib/accounts";
import { getSession } from "@/lib/session";
import { acceptInviteAction } from "@/app/actions";

export const metadata = { title: "Join workspace" };
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [inv, session] = await Promise.all([getInvite(token), getSession()]);
  if (!inv) {
    return (
      <AuthCard title="Invite not valid" subtitle="This invite link is invalid, revoked, or expired.">
        <Link href="/login" className={btn.secondary}>Go to sign in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={`Join ${inv.workspace_name}`} subtitle="You've been invited to collaborate on client onboarding in ClientFlow.">
      {session ? (
        <form action={acceptInviteAction.bind(null, token)} className="space-y-3">
          <p className="text-sm text-zinc-600">
            Signed in as <span className="font-medium text-zinc-900">{session.user.email}</span>.
          </p>
          <button className={`${btn.primary} w-full py-2`}>Join workspace</button>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          <Link href={`/signup?invite=${encodeURIComponent(token)}`} className={`${btn.primary} py-2`}>Create an account</Link>
          <Link href={`/login?invite=${encodeURIComponent(token)}`} className={`${btn.secondary} py-2`}>I already have an account</Link>
        </div>
      )}
    </AuthCard>
  );
}
