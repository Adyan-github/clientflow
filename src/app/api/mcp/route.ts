import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp";
import { authenticateMcpCredential } from "@/lib/accounts";
import { CORS_HEADERS, baseUrlFrom, corsPreflight } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function unauthorized(base: string, message: string) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message }, id: null }), {
    status: 401,
    headers: {
      "content-type": "application/json",
      ...CORS_HEADERS,
      "access-control-expose-headers": "www-authenticate",
      // Tells MCP clients (like Claude) where to discover our OAuth server and start "Sign in with ClientFlow".
      "www-authenticate": `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/api/mcp"`,
    },
  });
}

async function handle(req: Request): Promise<Response> {
  const base = baseUrlFrom(req.headers);
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  // ?key= supports clients that can't send headers; only workspace API keys are accepted there.
  const queryKey = new URL(req.url).searchParams.get("key") ?? "";
  const credential = bearer || (queryKey.startsWith("cfk_") ? queryKey : "");
  if (!credential) return unauthorized(base, "Authentication required. Connect via OAuth or use a workspace API key.");
  const ctx = await authenticateMcpCredential(credential);
  if (!ctx) return unauthorized(base, "Invalid or expired access token.");

  // Stateless mode: a fresh server + transport per request works on serverless platforms.
  const server = buildMcpServer(ctx, base);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    void server.close();
  }
}

export { handle as GET, handle as POST, handle as DELETE };
export const OPTIONS = corsPreflight;
