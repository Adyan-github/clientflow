import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";
import { label } from "@/lib/validation";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-500 disabled:opacity-60 transition-colors",
  secondary:
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-60 transition-colors",
  danger:
    "inline-flex items-center justify-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 transition-colors",
  ghost: "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 transition-colors",
};

const fieldBase =
  "rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
export const inputCls = `block w-full ${fieldBase}`;
/** Compact select for filter bars (no full width). */
export const selectCls = `inline-block ${fieldBase}`;

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section className={clsx("rounded-lg border border-zinc-200 bg-white shadow-sm", className)}>
      {title && (
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS_STYLES: Record<string, string> = {
  not_started: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  planning: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  in_progress: "bg-blue-50 text-blue-700 ring-blue-200",
  active: "bg-blue-50 text-blue-700 ring-blue-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  blocked: "bg-red-50 text-red-700 ring-red-200",
  on_hold: "bg-amber-50 text-amber-700 ring-amber-200",
  cancelled: "bg-zinc-50 text-zinc-400 ring-zinc-200 line-through",
};

const DOT: Record<string, string> = {
  not_started: "bg-zinc-400",
  planning: "bg-zinc-400",
  in_progress: "bg-blue-500",
  active: "bg-blue-500",
  completed: "bg-emerald-500",
  blocked: "bg-red-500",
  on_hold: "bg-amber-500",
  cancelled: "bg-zinc-300",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", STATUS_STYLES[status])}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", DOT[status])} />
      {label(status)}
    </span>
  );
}

const PRIORITY_STYLES: Record<string, string> = {
  low: "text-zinc-500",
  medium: "text-sky-700",
  high: "text-orange-600",
  urgent: "text-red-600 font-semibold",
};
const PRIORITY_BARS: Record<string, number> = { low: 1, medium: 2, high: 3, urgent: 4 };

export function PriorityBadge({ priority }: { priority: string }) {
  const n = PRIORITY_BARS[priority] ?? 0;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap text-xs", PRIORITY_STYLES[priority])}>
      <span className="flex items-end gap-px" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={clsx("w-[3px] rounded-sm", i <= n ? "bg-current" : "bg-zinc-200")} style={{ height: 3 + i * 2 }} />
        ))}
      </span>
      {label(priority)}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={clsx("flex items-center gap-2", className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
        <div className={clsx("h-full rounded-full", v === 100 ? "bg-emerald-500" : "bg-indigo-500")} style={{ width: `${v}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-zinc-500">{v}%</span>
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 rounded-full bg-zinc-100 p-3 text-zinc-400">{icon}</div>}
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Field({ label, name, children, hint }: { label: string; name?: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={name} className="block">
      <span className="mb-1 block text-xs font-medium text-zinc-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-400">{hint}</span>}
    </label>
  );
}

export function SourceTag({ source }: { source: string }) {
  return source === "mcp" ? (
    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-violet-700 ring-1 ring-inset ring-violet-200">
      via Claude
    </span>
  ) : null;
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const dt = new Date(d.length === 10 ? d + "T00:00:00Z" : d);
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return fmtDate(iso);
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-zinc-900 hover:text-indigo-600 hover:underline">
      {children}
    </Link>
  );
}
