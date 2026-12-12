# Screenshot Checklist & Live Demo Walkthrough

> **Verification Transparency Note:** Automated checks verified `vite build`, `vite preview`, Vitest React UI tests (`8/8`), and live Express REST integration (`52/52` backend tests + production boot checks). Because an interactive desktop/webview browser window was not connected in the terminal environment (`no active webview browser windows connected to Language Server`), visual browser screenshots have not been captured automatically yet. Use the checklist and demo script below to capture screenshots from your running app into `docs/screenshots/` before final submission.

---

## 1. Required Screenshot Checklist

Start both servers locally (`npm run dev:server` and `npm run dev:client`), open `http://localhost:5173`, and save captures using these exact filenames:

| # | Route | Target Filename | What to Capture |
| --- | --- | --- | --- |
| 1 | `/login` | `docs/screenshots/01-login-page.png` | Dark auth card showing email/password inputs and link to `/register`. |
| 2 | `/dashboard` | `docs/screenshots/02-main-dashboard.png` | Top 5 KPI cards (`Total`, `Active`, `Resolved`, `SEV-1`, `Average MTTR`) and UTC date range filter. |
| 3 | `/dashboard` (scrolled) | `docs/screenshots/03-analytics-charts.png` | Recharts Status Donut, Severity Stacked Bar, Daily Trends Line Chart, and Service-Wise Breakdown table. |
| 4 | `/incidents` | `docs/screenshots/04-incident-listing.png` | Incident table with search bar, severity/status/microservice filters, and `Post-Mortem Completed/Pending` indicator. |
| 5 | `/incidents/:id` | `docs/screenshots/05-incident-detail-lifecycle.png` | Incident detail card, affected services chips, permitted lifecycle transition button (`MITIGATED` / `RESOLVED`), and visual UTC `LifecycleTimeline`. |
| 6 | `/services` & `/services/:id` | `docs/screenshots/06-microservice-management.png` | Service registry table showing live impact counts (`Total`, `Active`, `SEV-1`) + `ADMIN` Create/Edit/Delete controls. |
| 7 | `/postmortems/:id` | `docs/screenshots/07-postmortem-report.png` | 6-section blameless post-mortem viewer (`Summary`, `Root Cause`, `Business Impact`, `Resolution Steps`, `Lessons Learned`, `Preventive Actions`) + incident header. |

---

## 2. Step-by-Step Live Assessment Demo Walkthrough

1. **Bootstrap & Admin Login (RBAC Showcase)**
   - Run `npm run seed:admin` in `server/` to initialize the first `ADMIN` account without exposing admin signup publicly.
   - Open `/register` to demonstrate that public registration creates an `ENGINEER` account only (attempting `role: "ADMIN"` via Postman/curl returns `403 Forbidden`).
   - Sign in as the `ADMIN` account on `/login`.
2. **Microservice Registration (`/services`)**
   - Register two production microservices (e.g., `auth-gateway` and `billing-api`) as `ADMIN`.
   - Contrast by signing in as `ENGINEER` to show Create/Edit/Delete service actions are hidden in UI and return `403` on the API.
3. **Incident Recording & Strict Lifecycle (`/incidents`, `/incidents/:id`)**
   - Report a `SEV-1` incident linked to `auth-gateway`, assigned to an engineer. Initial status is `INVESTIGATING` with server-stamped `detectedAt`.
   - Attempt skipping directly to `RESOLVED` via Postman (`409 Conflict`) to show backend enforcement.
   - Transition `INVESTIGATING -> MITIGATED` (comment: `"Rolled back ingress chart"`), then `MITIGATED -> RESOLVED`.
   - Inspect the chronological UTC `LifecycleTimeline`.
4. **Live MongoDB Analytics & MTTR (`/dashboard`)**
   - Reload `/dashboard` to show KPIs updated live from MongoDB `$facet` and `$lookup` aggregation pipelines (`Average MTTR` computed strictly across resolved incidents).
5. **Post-Mortem Documentation (`/postmortems`)**
   - Demonstrate that unresolved (`INVESTIGATING` / `MITIGATED`) incidents cannot receive post-mortems (`409 Conflict`).
   - Create and inspect the 6-section post-mortem on the newly `RESOLVED` incident, showing `postMortemCompleted: true` propagated back to `/incidents`.
6. **Role Administration (`/users`, `ADMIN` only)**
   - Navigate to `/users` as `ADMIN`, promote an `ENGINEER` user, and confirm the UI prevents changing your own active admin role (backed by `403 Forbidden` on `PATCH /api/users/:id/role`).
