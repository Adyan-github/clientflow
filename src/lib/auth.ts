// Works in both the Node.js and Edge (middleware) runtimes: uses Web Crypto only.

export const SESSION_COOKIE = "cf_session";

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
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

/** Dashboard session cookie value: HMAC-SHA256 of a fixed label keyed by APP_PASSWORD (the password never leaves the server). */
export async function sessionToken(): Promise<string | null> {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("clientflow-session-v1"));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
