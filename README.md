# ClientFlow

Client onboarding management for service businesses, operated by **your own Claude** through the **Model Context Protocol (MCP)**.

- **Claude** is the brain: it understands requests, drafts onboarding plans, and writes tasks.
- **MCP** is the bridge: ClientFlow exposes typed, validated tools at `/api/mcp`.
- **ClientFlow** is the system of record: clients, onboarding projects, tasks, statuses, deadlines, an activity log, and a dashboard that keeps working after the chat ends.

ClientFlow contains **no AI integrations or model calls**. All reasoning comes from the customer's own Claude subscription.

## Architecture

```
Claude (claude.ai / Desktop / Code)
   │  MCP · Streamable HTTP · bearer or ?key= token
   ▼
Next.js on Vercel ──► /api/mcp  (official @modelcontextprotocol/sdk, stateless)
   │                  /(app)    (dashboard: server components + server actions)
   ▼
src/lib/services.ts   one service layer: zod validation, transactions, activity log
   ▼
Supabase Postgres     clients · onboarding_projects · onboarding_tasks · activity_logs
```

- The UI and MCP share the same service layer, so an MCP tool does exactly what the equivalent UI action does.
- Database access happens only on the server, through `DATABASE_URL`. RLS is enabled with no policies, so Supabase's public anon API can't read the tables.
- A composite foreign key guarantees a task's client always matches its project's client. Deletes cascade; activity rows are kept with their references set to null.
- The dashboard is protected by `APP_PASSWORD` (HMAC session cookie). The MCP endpoint is protected by `MCP_API_KEY`.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `create_client` | Create a client |
| `create_onboarding_project` | Create an onboarding project for a client |
| `create_onboarding_task` | Add a task (uses the client's active project; creates one if none exists) |
| `update_task` | Partial update: only the supplied fields change |
| `list_clients` | Clients with status and progress |
| `get_client_details` | Client, projects, tasks, progress, and activity |
| `list_tasks` | Filter by client, project, status, priority, overdue |
| `update_client` | Partial client update |
| `delete_task` | Two-step: preview first, then `confirm: true` deletes |
| `update_project_status` | Set project status (auto-completes the client when every project is done) |
| `list_projects`, `get_dashboard_summary` | Read helpers |

## Local development

```bash
cp .env.example .env.local        # fill in values (a local Postgres works: postgres://postgres@localhost:5432/clientflow)
npm install
npm run db:migrate                # needs DATABASE_URL exported in the shell
npm run dev
MCP_API_KEY=... npm run test:mcp  # end-to-end MCP test against http://localhost:3000/api/mcp
```

## Deploy (Supabase + Vercel)

1. **Supabase:** create a project. Copy *Connect → Transaction pooler* connection string (port 6543) and put your database password in it.
2. **Schema:** run `DATABASE_URL="<that string>" npm run db:migrate`, or paste `db/schema.sql` into the Supabase SQL editor and run it.
3. **Vercel:** *Add New → Project →* import this GitHub repo. The defaults are fine. Add these env vars:
   - `DATABASE_URL`: the pooler string
   - `MCP_API_KEY`: generate one with `openssl rand -hex 24`
   - `APP_PASSWORD`: the dashboard password
   - `APP_URL`: e.g. `https://clientflow-xyz.vercel.app` (you can add it after the first deploy, then redeploy)
4. **Verify:** `MCP_URL=https://<app>/api/mcp MCP_API_KEY=<key> npm run test:mcp`
5. **Connect Claude:** in claude.ai go to *Settings → Connectors → Add custom connector*. Use URL `https://<app>/api/mcp?key=<MCP_API_KEY>`.
   For Claude Code: `claude mcp add --transport http clientflow https://<app>/api/mcp --header "Authorization: Bearer <key>"`.

## Known MVP limits

- Single workspace (single tenant). Multi-tenant accounts plus OAuth for the MCP connector are the next milestone.
- A key passed as `?key=` can show up in request logs. Rotate `MCP_API_KEY` if it leaks. OAuth will replace this.
