// End-to-end MCP test using the official SDK client.
// Usage: MCP_URL="https://your-app.vercel.app/api/mcp" MCP_API_KEY=cfk_... node scripts/test-mcp.mjs
// (create a workspace API key in Settings → API keys; the test creates records in that workspace)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.env.MCP_URL ?? "http://localhost:3000/api/mcp";
const key = process.env.MCP_API_KEY;
if (!key) throw new Error("Set MCP_API_KEY");

const transport = new StreamableHTTPClientTransport(new URL(url), {
  requestInit: { headers: { Authorization: `Bearer ${key}` } },
});
const client = new Client({ name: "clientflow-test", version: "1.0.0" });
await client.connect(transport);

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`); if (!cond) failures++; };
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content[0].text;
  const jsonStart = text.indexOf("\n\n");
  return { isError: !!r.isError, text, data: jsonStart > -1 ? JSON.parse(text.slice(jsonStart + 2)) : null };
};

const { tools } = await client.listTools();
const names = tools.map((t) => t.name);
const required = ["create_client","create_onboarding_project","create_onboarding_task","update_task","list_clients",
  "get_client_details","list_tasks","update_client","delete_task","update_project_status"];
check(required.every((n) => names.includes(n)), `all 10 required tools exposed (${names.length} total)`);

const stamp = Date.now().toString().slice(-5);
const c = await call("create_client", { company_name: `Acme Technologies ${stamp}`, contact_person: "John Smith",
  email: "john@acme.example", industry: "SaaS", start_date: "2026-12-01", expected_completion_date: "2027-01-15", notes: "MCP test" });
check(!c.isError && c.data.id, "create_client");
const clientId = c.data.id;

const p = await call("create_onboarding_project", { client_id: clientId, project_name: "Acme Onboarding", description: "Standard onboarding" });
check(!p.isError && p.data.client_id === clientId, "create_onboarding_project");

const titles = ["Documentation collection", "Account setup", "Technical integration", "Team training", "Go-live"];
const taskIds = [];
for (const [i, t] of titles.entries()) {
  const r = await call("create_onboarding_task", { client_id: clientId, task_title: t, description: `${t} step`,
    priority: i === 2 ? "high" : "medium", due_date: `2026-12-${String(5 + i * 5).padStart(2, "0")}` });
  check(!r.isError && r.data.task.project_id === p.data.id, `create_onboarding_task: ${t}`);
  taskIds.push(r.data.task.id);
}

const u = await call("update_task", { task_id: taskIds[0], status: "completed" });
check(!u.isError && u.data.status === "completed" && u.data.priority === "medium" && u.data.description === "Documentation collection step",
  "update_task changes only supplied fields");

const d = await call("get_client_details", { client_id: clientId });
check(!d.isError && d.data.tasks.length === 5 && d.data.progress.progress_percent === 20 && d.data.client.status === "in_progress",
  "get_client_details shows 5 tasks, 20% progress, client in progress");

const lc = await call("list_clients", { search: stamp });
check(!lc.isError && lc.data.length === 1 && lc.data[0].tasks.completed === 1, "list_clients");

const lt = await call("list_tasks", { client_id: clientId, status: "not_started" });
check(!lt.isError && lt.data.length === 4, "list_tasks with filters");

const uc = await call("update_client", { client_id: clientId, phone: "+91 98765 43210" });
check(!uc.isError && uc.data.phone === "+91 98765 43210" && uc.data.contact_person === "John Smith", "update_client partial update");

const prev = await call("delete_task", { task_id: taskIds[4] });
const still = await call("list_tasks", { client_id: clientId });
check(!prev.isError && still.data.length === 5, "delete_task without confirm does not delete");
const del = await call("delete_task", { task_id: taskIds[4], confirm: true });
const after = await call("list_tasks", { client_id: clientId });
check(!del.isError && after.data.length === 4, "delete_task with confirm deletes");

const ps = await call("update_project_status", { project_id: p.data.id, status: "completed" });
const d2 = await call("get_client_details", { client_id: clientId });
check(!ps.isError && d2.data.client.status === "completed", "update_project_status (client auto-completed)");

// Validation & error handling
const bad1 = await call("create_client", { company_name: "X", contact_person: "Y", email: "not-an-email" });
check(bad1.isError && /email/i.test(bad1.text), "rejects invalid email");
const bad2 = await call("update_task", { task_id: "00000000-0000-0000-0000-000000000000", status: "completed" });
check(bad2.isError && /NOT_FOUND/.test(bad2.text), "unknown task → NOT_FOUND");
const bad3 = await call("create_onboarding_task", { client_id: clientId, task_title: "x", due_date: "2026-02-30" });
check(bad3.isError && /date/i.test(bad3.text), "rejects impossible date");
const bad4 = await call("get_client_details", { client_id: "abc" });
check(bad4.isError && /UUID/.test(bad4.text), "rejects malformed id");

const s = await call("get_dashboard_summary");
check(!s.isError && s.data.total_clients >= 1, "get_dashboard_summary");

console.log(`\nTest client id: ${clientId}`);
await client.close();
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL MCP TESTS PASSED");
process.exit(failures ? 1 : 0);
