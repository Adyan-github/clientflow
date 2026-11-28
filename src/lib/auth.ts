import { createHmac, timingSafeEqual } from "node:crypto";

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Validates the MCP access token from `Authorization: Bearer <key>` or `?key=<key>`. */
export function checkMcpAuth(req: Request): "ok" | "unconfigured" | "denied" {
  const expected = process.env.MCP_API_KEY;
  if (!expected) return "unconfigured";
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const query = new URL(req.url).searchParams.get("key") ?? "";
  return (bearer && safeEqual(bearer, expected)) || (query && safeEqual(query, expected)) ? "ok" : "denied";
}

/** Session cookie value for the dashboard: an HMAC of the app password, so the password itself is never stored client-side. */
export function sessionToken(): string | null {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("clientflow-session-v1").digest("hex");
}
