# ClientFlow: Business Model (v0, hypotheses to validate)

## 1. Positioning
**ClientFlow is the operational system of record for client onboarding. Your Claude runs it.**
Customers pay for persistent client infrastructure: records, status, deadlines, accountability, and history. They don't pay us for AI. Their Claude subscription does the thinking, so we carry no inference cost and no AI markup.

## 2. Target segments (in priority order)
| Segment | Why first | Onboarding pain |
| --- | --- | --- |
| Digital / marketing agencies (5–50 staff) | High client churn-in, already use Claude, tool-savvy | Access/asset collection, kickoff, brand docs |
| CA / accounting & compliance firms (India) | Very document-heavy, repeatable checklists, large market | KYC, GST/PAN docs, engagement letters |
| IT services & SaaS implementation teams | Multi-step technical onboarding with milestones | Integration, UAT, training, go-live |
| Consulting & business services | Bespoke engagements and inconsistent processes | Scoping, contracts, stakeholder mapping |

**Ideal first customer:** an Indian agency or CA firm with 5–30 staff, 3–15 new clients a month, already paying for Claude Pro/Team.

## 3. Value proposition
- **"Describe it, and it exists":** one sentence to Claude produces a client, a project, and a full task plan in a real system of record.
- **Nothing gets lost when the chat ends:** progress, overdue work, and an audit trail live in the dashboard.
- **No AI tax:** competitors bundle and mark up AI. We use the AI the customer already pays for.
- **Consistency:** every client gets the same onboarding standard, and managers see portfolio health at a glance.

## 4. Competitive differentiation
| | Generic PM (Asana, ClickUp, Trello) | Onboarding tools (Rocketlane, Moxo, Content Snare, Dubsado) | Spreadsheets | **ClientFlow** |
| --- | --- | --- | --- | --- |
| Onboarding-specific model | ✗ | ✓ | ✗ | ✓ |
| Claude-native via MCP | partial / generic | ✗ | ✗ | ✓ built for it |
| Price for a 10-person agency | ₹8–25k/mo | ₹10–40k/mo | free | ₹1.5–5k/mo |
| Setup time | days | weeks | — | minutes |

**Moat over time:** onboarding templates per industry, accumulated client history, workflow data (cycle time and bottlenecks), and being the default MCP onboarding connector before incumbents add one.

**Main risk:** incumbents ship MCP servers. Mitigation: go deep on onboarding (client portal, document collection, templates), sell to the India/SMB price point, and move faster.

## 5. Pricing evaluation
The original hypotheses (Free / ₹999–1,999 / ₹3,999–5,999) **make commercial sense**. They sit well below Rocketlane-class tools and roughly level with Indian SMB SaaS (Clientjoy, Zoho apps). Recommendation:

| Plan | Price (annual / monthly billing) | Limits | Purpose |
| --- | --- | --- | --- |
| **Starter** | Free | 1 user, 3 active clients, MCP included | Acquisition, MCP-directory traffic |
| **Professional** | ₹1,499/mo (₹1,249 annual) | 5 users, 25 active clients, templates | Core plan for small agencies and CA firms |
| **Business** | ₹4,999/mo (₹3,999 annual) | 20 users, unlimited clients, client portal, roles, exports | Growing firms |
| International | $19 / $59 | same tiers | Later, through MCP directories |

Reasoning: ₹999 underprices a tool that replaces ~2–4 hours of admin per client. ₹1,499 still clears the "credit-card decision" threshold for an agency owner. Gate on **active clients**, since that tracks the value delivered, rather than seats alone.

## 6. Costs
| Item | Early stage (MVP to ~100 customers) | ~1,000 customers |
| --- | --- | --- |
| Vercel Pro | $20/mo (~₹1,700) | ~$150/mo |
| Supabase Pro | $25/mo (~₹2,100) | ~$100–300/mo (bigger compute) |
| Domain, email, monitoring | ~₹1,000/mo | ~₹8,000/mo |
| **Total infra** | **~₹5,000/mo** | **~₹40,000–60,000/mo** |
| **Infra cost per customer** | ~₹50/mo at 100 customers | **~₹40–60/mo** |

There is no LLM cost. **Gross margin is about 95%+** on Professional. The real costs are people, sales, and support.

## 7. Customer acquisition: the first 100 customers
1. **Founder-led outreach (customers 0–20):** 200 hand-picked Indian agencies and CA firms through LinkedIn, warm intros, and WhatsApp/agency communities. Offer: "We'll set up your onboarding template for free." Do a 15-minute demo that creates a client live from Claude.
2. **MCP and Claude ecosystem (20–60):** list in MCP connector directories, post demo videos ("one sentence → full onboarding"), and write content for Claude power-user communities. The free tier converts this traffic.
3. **Templates as SEO (40–100):** publish public onboarding checklists ("GST client onboarding checklist", "SEO agency onboarding template"), each importable into ClientFlow through Claude.
4. **Partners:** Claude and AI-automation consultants, plus CA-firm software resellers, at a 20% recurring referral fee.
5. **Activation metric:** the first client created through MCP plus 5 tasks completed within 7 days. Optimise onboarding around it.

Target funnel: 1,000 signups → 25% activate → ~40% of those convert → **100 paying**.

## 8. One-year outlook (illustrative targets)
| Month | Paying customers | Blended ARPU | MRR |
| --- | --- | --- | --- |
| 3 | 20 | ₹1,600 | ₹32k |
| 6 | 70 | ₹1,900 | ₹1.3L |
| 12 | 200 | ₹2,200 | **₹4.4L (~₹53L ARR)** |

Product roadmap for year 1: multi-tenant accounts and OAuth for MCP (**required before charging**), a client-facing portal with document upload, onboarding templates, email reminders for overdue tasks, roles, and CSV export.

## 9. Three-year opportunity
- **Horizontal:** onboarding leads into account management and renewals, becoming the client-ops layer for service firms.
- **Platform:** MCP is spreading to other assistants, so the same tools serve any MCP client and widen the market beyond Claude.
- **Template marketplace:** industry experts sell onboarding playbooks, and we take a cut.
- **International:** USD pricing for agencies in the US, UK, and Australia through directories.
- Scenario: 3,000 customers × ₹2,500 ARPU ≈ **₹9 Cr ARR**, with strong margins because there is no inference cost.
