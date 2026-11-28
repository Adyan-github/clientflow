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
- **Accounts & tenancy:** email/password sign-up (scrypt hashes, DB-backed sessions). Every business record carries a `workspace_id`; every query is scoped to the caller's workspace and composite foreign keys stop cross-workspace references. Owners invite teammates with expiring links.
- **MCP auth:** OAuth 2.1 authorization server built in (dynamic client registration, PKCE S256, rotating refresh tokens, RFC 9728/8414 discovery). Claude shows "Sign in with ClientFlow" and gets a token scoped to one workspace. Workspace API keys (`cfk_…`) are available for scripts. Only SHA-256 hashes of tokens/keys are stored.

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
MCP_API_KEY=cfk_... npm run test:mcp  # MCP test; create the key in Settings → API keys
```

## Deploy (Supabase + Vercel)

1. **Supabase:** create a project. Copy *Connect → Transaction pooler* connection string (port 6543) and put your database password in it.
2. **Schema:** run `DATABASE_URL="<that string>" npm run db:migrate`, or paste `db/schema.sql` into the Supabase SQL editor and run it.
3. **Vercel:** *Add New → Project →* import this GitHub repo. Add env vars:
   - `DATABASE_URL`: the pooler string
   - `APP_URL`: e.g. `https://clientflow-xyz.vercel.app` (recommended; used as the OAuth issuer)
   - `APP_PASSWORD`: optional, only needed to claim data created before accounts existed
4. **Sign up** at your URL to create the first workspace.
5. **Connect Claude:** claude.ai → *Settings → Connectors → Add custom connector* → URL `https://<app>/api/mcp` → *Connect* → sign in → *Allow access*.
   Claude Code: `claude mcp add --transport http clientflow https://<app>/api/mcp`.
6. **Verify:** create an API key in Settings, then `MCP_URL=https://<app>/api/mcp MCP_API_KEY=cfk_... npm run test:mcp`

## Known limits

- No email sending yet: no password-reset or email verification flow (an owner can't reset a teammate's password). Next milestone.
- No login rate limiting beyond scrypt cost; add an edge rate limiter before a public launch.
- Roles are owner/member only.
