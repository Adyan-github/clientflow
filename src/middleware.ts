import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";

// Fast gate only: the session is fully validated against the database in the app layout and in every
// server action (requireSession / requireCtx). Requests without a session cookie go to the login page.
export function middleware(req: NextRequest) {
  if (req.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  const url = req.nextUrl.clone();
  const next = req.nextUrl.pathname + req.nextUrl.search;
  url.pathname = "/login";
  url.search = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Public: auth pages, invite links, all API routes (MCP + OAuth protect themselves), discovery docs, static assets.
  matcher: ["/((?!login|signup|invite|api/|\\.well-known|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
