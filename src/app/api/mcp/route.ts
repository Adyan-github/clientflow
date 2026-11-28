import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp";
import { checkMcpAuth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function jsonRpcError(status: number, message: string) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32001, message }, id: null }), {
    status,
    headers: { "content-type": "application/json", ...(status === 401 ? { "www-authenticate": 'Bearer realm="clientflow"' } : {}) },
  });
}

async function handle(req: Request): Promise<Response> {
  const auth = checkMcpAuth(req);
  if (auth === "unconfigured") return jsonRpcError(503, "MCP_API_KEY is not configured on the server.");
  if (auth === "denied") return jsonRpcError(401, "Unauthorized: missing or invalid MCP access key.");

  // Stateless mode: a fresh server + transport per request works on serverless platforms.
  const server = buildMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // JSON response mode has fully produced the body by now.
    void server.close();
  }
}

export { handle as GET, handle as POST, handle as DELETE };
