import Link from "next/link";
import { SignupForm } from "./signup-form";
import { AuthCard } from "@/components/auth-card";
import { getInvite, legacyWorkspaceClaimable } from "@/lib/accounts";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; invite?: string }> }) {
  const { next, invite } = await searchParams;
  const inv = invite ? await getInvite(invite) : null;
  const claimable = !inv && !!process.env.APP_PASSWORD && (await legacyWorkspaceClaimable());
  const q = new URLSearchParams(Object.entries({ next, invite }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <AuthCard
      title={inv ? `Join ${inv.workspace_name}` : "Create your ClientFlow account"}
      subtitle={inv ? "You've been invited to a ClientFlow workspace." : "Set up your workspace in under a minute."}
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/login${q ? `?${q}` : ""}`} className="font-medium text-indigo-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {invite && !inv ? (
        <p className="text-sm text-red-600">This invite link is invalid or has expired. Ask the workspace owner for a new one.</p>
      ) : (
        <SignupForm next={next} invite={inv ? invite : undefined} claimable={claimable} />
      )}
    </AuthCard>
  );
}
