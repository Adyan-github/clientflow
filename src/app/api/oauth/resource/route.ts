import { baseUrlFrom, corsPreflight, json } from "@/lib/url";

export const dynamic = "force-dynamic";

/** RFC 9728 protected resource metadata (served at /.well-known/oauth-protected-resource[/api/mcp]). */
export function GET(req: Request) {
  const base = baseUrlFrom(req.headers);
  return json({
    resource: `${base}/api/mcp`,
    authorization_servers: [base],
    bearer_methods_supported: ["header"],
    scopes_supported: ["clientflow"],
    resource_name: "ClientFlow",
  });
}

export const OPTIONS = corsPreflight;
