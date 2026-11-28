"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LayoutDashboard, Users, FolderKanban, CheckSquare, Activity, Plug, LogOut, Menu, X, Settings } from "lucide-react";
import { useState } from "react";
import { logoutAction, switchWorkspaceAction } from "@/app/actions";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/projects", label: "Onboarding Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/activity", label: "Activity", icon: Activity },
];

export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-white">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12h5l3-7 3 14 3-7h2" />
        </svg>
      </div>
      <span className="text-[15px] font-semibold tracking-tight text-zinc-900">ClientFlow</span>
    </div>
  );
}

type WS = { id: string; name: string };

function WorkspaceSwitcher({ workspace, workspaces }: { workspace: WS; workspaces: WS[] }) {
  if (workspaces.length < 2)
    return <p className="truncate px-2.5 text-xs font-medium text-zinc-500">{workspace.name}</p>;
  return (
    <form action={switchWorkspaceAction} className="px-1.5">
      <select
        name="workspace_id"
        defaultValue={workspace.id}
        aria-label="Switch workspace"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full truncate rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700"
      >
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>{w.name}</option>
        ))}
      </select>
    </form>
  );
}

export function Sidebar({ user, workspace, workspaces }: { user: { name: string; email: string }; workspace: WS; workspaces: WS[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
      <div className="mb-3">
        <WorkspaceSwitcher workspace={workspace} workspaces={workspaces} />
      </div>
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          className={clsx(
            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
            isActive(href) ? "bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {label}
        </Link>
      ))}
      <div className="mt-auto flex flex-col gap-0.5 pb-4 pt-6">
        <Link
          href="/connect"
          onClick={() => setOpen(false)}
          className={clsx(
            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
            isActive("/connect") ? "bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
          )}
        >
          <Plug className="h-4 w-4" /> Connect Claude
        </Link>
        <Link
          href="/settings"
          onClick={() => setOpen(false)}
          className={clsx(
            "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
            isActive("/settings") ? "bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
          )}
        >
          <Settings className="h-4 w-4" /> Settings
        </Link>
        <div className="mt-3 border-t border-zinc-200 px-2.5 pt-3">
          <p className="truncate text-sm font-medium text-zinc-900">{user.name}</p>
          <p className="truncate text-xs text-zinc-500">{user.email}</p>
        </div>
        <form action={logoutAction}>
          <button className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </form>
      </div>
    </nav>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 lg:hidden">
        <Logo />
        <button onClick={() => setOpen(!open)} className="rounded p-1 text-zinc-600 hover:bg-zinc-100" aria-label="Toggle navigation">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && <div className="fixed inset-0 top-[53px] z-20 flex flex-col bg-zinc-50 pt-3 lg:hidden">{nav}</div>}
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-zinc-200 bg-zinc-50/80 lg:flex">
        <div className="px-5 py-5">
          <Logo />
        </div>
        {nav}
      </aside>
    </>
  );
}
