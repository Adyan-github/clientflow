import { LoginForm } from "./login-form";
import { Logo } from "@/components/sidebar";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-semibold">Sign in to your workspace</h1>
          <p className="mb-5 mt-1 text-sm text-zinc-500">Enter your workspace password to continue.</p>
          <LoginForm next={next} />
        </div>
        <p className="mt-4 text-center text-xs text-zinc-400">Client onboarding, operated by your Claude.</p>
      </div>
    </div>
  );
}
