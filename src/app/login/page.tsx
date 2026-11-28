import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { AuthCard } from "@/components/auth-card";
import { getSession, safeNext } from "@/lib/session";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; invite?: string }> }) {
  const { next, invite } = await searchParams;
  if (!invite && (await getSession())) redirect(safeNext(next));
  const q = new URLSearchParams(Object.entries({ next, invite }).filter(([, v]) => v) as [string, string][]).toString();
  return (
    <AuthCard
      title="Sign in to ClientFlow"
      subtitle="Welcome back."
      footer={
        <>
          New to ClientFlow?{" "}
          <Link href={`/signup${q ? `?${q}` : ""}`} className="font-medium text-indigo-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={next} invite={invite} />
    </AuthCard>
  );
}
