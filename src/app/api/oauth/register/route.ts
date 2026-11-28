import { registerOAuthClient } from "@/lib/accounts";
import { ServiceError } from "@/lib/services";
import { corsPreflight, json } from "@/lib/url";

export const dynamic = "force-dynamic";

/** RFC 7591 dynamic client registration — lets Claude register itself as an OAuth client. */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "Body must be JSON" }, 400);
  }
  try {
    return json(await registerOAuthClient(body), 201);
  } catch (e) {
    if (e instanceof ServiceError) return json({ error: "invalid_client_metadata", error_description: e.message }, 400);
    console.error("[oauth/register]", e);
    return json({ error: "server_error" }, 500);
  }
}

export const OPTIONS = corsPreflight;
