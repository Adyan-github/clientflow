import { OAuthError, authenticateClient, exchangeAuthCode, refreshAccessToken } from "@/lib/accounts";
import { corsPreflight, json } from "@/lib/url";

export const dynamic = "force-dynamic";

async function readParams(req: Request): Promise<URLSearchParams> {
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await req.json()) as Record<string, unknown>;
    return new URLSearchParams(Object.entries(body).map(([k, v]) => [k, String(v)]));
  }
  return new URLSearchParams(await req.text());
}

/** OAuth 2.1 token endpoint: authorization_code (with PKCE) and refresh_token grants. */
export async function POST(req: Request) {
  try {
    const p = await readParams(req);
    let clientId = p.get("client_id") ?? undefined;
    let clientSecret = p.get("client_secret") ?? undefined;
    const basic = req.headers.get("authorization");
    if (basic?.toLowerCase().startsWith("basic ")) {
      const [id, secret] = Buffer.from(basic.slice(6), "base64").toString().split(":");
      clientId = decodeURIComponent(id ?? "");
      clientSecret = decodeURIComponent(secret ?? "");
    }
    const client = await authenticateClient(clientId, clientSecret);
    const grant = p.get("grant_type");
    if (grant === "authorization_code") {
      return json(await exchangeAuthCode(client, p.get("code") ?? "", p.get("redirect_uri") ?? "", p.get("code_verifier") ?? ""));
    }
    if (grant === "refresh_token") {
      return json(await refreshAccessToken(client, p.get("refresh_token") ?? ""));
    }
    throw new OAuthError("unsupported_grant_type", "Only authorization_code and refresh_token are supported");
  } catch (e) {
    if (e instanceof OAuthError) return json({ error: e.error, error_description: e.description }, e.status);
    console.error("[oauth/token]", e);
    return json({ error: "server_error" }, 500);
  }
}

export const OPTIONS = corsPreflight;
