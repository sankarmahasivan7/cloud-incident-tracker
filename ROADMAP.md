# Implementation Roadmap — Cloud Incident & Post-Mortem Tracker

This roadmap defines the incremental delivery plan following Stage 1 (Project Initialization & Architecture Setup). Each stage builds verifiable vertical slices without bypassing validation, security, or testing standards.

---

## Stage 1 — Project Initialization & Architecture Setup (Completed)

- Directory structure for `server/` and `client/` following clean separation of concerns.
- Express backend entry (`server.js`), application factory (`app.js`), environment configuration (`config/env.js`), centralized error handling (`middleware/errorMiddleware.js`, `utils/ApiError.js`), and `GET /api/health` readiness endpoint.
- React + Vite + Tailwind CSS shell (`AppLayout`, `SystemStatusPage`, Axios `apiClient` and `healthService`).
- Environment templates (`.env.example`), `.gitignore`, `README.md`, and `ROADMAP.md`.

---

## Stage 2 — Database Connectivity & Core Mongoose Models (Completed)

**Backend Dependencies Added:** `mongoose`, `bcryptjs`

### Implemented Scope
1. **MongoDB Atlas Connection (`server/config/db.js`, `server/config/env.js`, `server/server.js`)**
   - Uses `MONGODB_URI` from environment variables with connection failure handling, non-sensitive connection logging, and `disconnectDatabase()` on graceful shutdown.
   - Prevents the HTTP server from accepting requests before `connectDatabase()` resolves.
   - Updates `GET /api/health` to report non-sensitive database readiness (`database.status`, `database.name`).
2. **Mongoose Schemas & Relationships (`server/models/`)**
   - `User.js`: `name`, `email` (unique, email validated), `password` (`select: false`, bcrypt hashed in `pre('save')`, stripped in `toJSON`/`toObject`), `role` (`ADMIN` | `ENGINEER`), timestamps, and `comparePassword()`.
   - `Service.js`: `name` (unique), `description`, `environment` (`PRODUCTION` | `STAGING` | `DEVELOPMENT`), `owner`, timestamps, and virtual `incidents`.
   - `Incident.js`: `incidentId` (unique immutable `INC-YYYYMMDD-XXXXXX` via `generateIncidentId`), `title`, `description`, `severity` (`SEV-1`..`SEV-4`), `status` (`INVESTIGATING` | `MITIGATED` | `RESOLVED`), `affectedServices` (`ObjectId[]` ref `Service`), `reportedBy` (`ObjectId` ref `User`), `assignedTo` (`ObjectId` ref `User`), `detectedAt`, `mitigatedAt`, `resolvedAt`, timestamps, chronological validation, and compound/field indexes.
   - `PostMortem.js`: `incident` (unique `ObjectId` ref `Incident`), `summary`, `rootCause`, `businessImpact`, `resolutionSteps`, `lessonsLearned`, `preventiveActions`, `createdBy` (`ObjectId` ref `User`), timestamps.

---

## Stage 3 — Authentication, RBAC & Request Validation (Completed)

**Backend Dependencies Added:** `jsonwebtoken`, `zod`

### Implemented Scope
1. **Validation Layer (`server/validators/`, `server/middleware/validateMiddleware.js`)**
   - Generic Zod request validation middleware validating `body`, `params`, and `query` and throwing structured `ApiError(400, ...)`.
2. **Authentication Service & Endpoints (`authService.js`, `authController.js`, `authRoutes.js`)**
   - `POST /api/auth/register` (hashes password with bcrypt, defaults to `ENGINEER`, rejects non-`ENGINEER` self-assignment with `403`, handles duplicate emails with `409`).
   - `POST /api/auth/login` (timing-normalized password verification, issues signed HS256 JWT with `userId` and `role`, generic `401` on invalid credentials).
   - `GET /api/auth/me` (returns authenticated user profile without password hashes).
3. **Auth, Role Middleware & User Admin APIs (`authMiddleware.js`, `userService.js`, `userController.js`, `userRoutes.js`, `utils/seedAdmin.js`)**
   - `authenticate`: verifies Bearer JWT and fetches live user/role state from MongoDB.
   - `authorizeRoles(...roles)`: enforces `ADMIN` vs `ENGINEER` access policies (`403` on unauthorized roles).
   - `GET /api/users` and `PATCH /api/users/:id/role` (`ADMIN` only; prevents self-role changes).
   - `npm run seed:admin` idempotent environment-driven initial `ADMIN` bootstrap script.

---

## Stage 4 — Incident Management REST APIs (Completed)

### Implemented Scope
1. **Incident Validators & Utilities (`server/validators/incidentValidators.js`, `server/utils/escapeRegex.js`)**
   - `z.strictObject` schemas rejecting protected/unknown fields and direct `status` updates on `POST` and `PATCH`.
   - Bounded integer pagination (`page`, `limit`), query filter validation, ObjectId validation, and literal regex escaping for search.
2. **Incident Service, Controller & Routes (`incidentService.js`, `incidentController.js`, `incidentRoutes.js`)**
   - `POST /api/incidents`: validates referenced `Service` & `User` IDs in parallel, auto-generates unique `incidentId`, binds `reportedBy`, and defaults `status` to `INVESTIGATING`.
   - `GET /api/incidents`: paginated, sorted by `createdAt`, filterable by `severity`, `status`, `service`/`serviceId`, `assignedTo`, and `search` (`title` or `incidentId`), returning `.lean()` populated rows and pagination metadata.
   - `GET /api/incidents/:id`: populated incident details with `400`/`404` error handling.
   - `PATCH /api/incidents/:id`: partial updates to `title`, `description`, `severity`, `affectedServices`, and `assignedTo` only.
   - `DELETE /api/incidents/:id`: `ADMIN`-only deletion blocked with `409` if an associated `PostMortem` exists.

---

## Stage 5 — Incident Lifecycle Management Engine (Completed)

### Implemented Scope
1. **Lifecycle Rules & Schema History (`server/utils/incidentLifecycle.js`, `server/models/Incident.js`)**
   - Enforces `INVESTIGATING -> MITIGATED -> RESOLVED`, rejecting skips (`INVESTIGATING -> RESOLVED`), backward transitions (`MITIGATED -> INVESTIGATING`), terminal exits from `RESOLVED`, and repeated transitions with `409 Conflict`.
   - Embeds `statusHistory` entries (`previousStatus`, `newStatus`, `changedBy`, `changedAt`, `comment`) in `Incident`.
2. **Atomic Concurrency Control, Timestamps & Endpoints (`incidentLifecycleService.js`, `incidentController.js`, `incidentRoutes.js`)**
   - `PATCH /api/incidents/:id/status`: validates status & optional comment, ignores client-supplied timestamps, stamps monotonic server UTC `mitigatedAt`/`resolvedAt`, and executes single-document conditional `findOneAndUpdate` (`{ _id, status, mitigatedAt/resolvedAt: null }`) so concurrent updates produce one winner (`200`) and conflicts (`409`) without duplicate history.
   - `GET /api/incidents/:id/history`: returns chronological transition history with populated `changedBy` details.

---

## Stage 6 — Microservice Registry, Service History & Impact Analytics (Completed)

### Implemented Scope
1. **Shared Validators & Indexes (`commonValidators.js`, `serviceValidators.js`, `Service.js`, `Incident.js`)**
   - Shared Zod validation primitives and added `{ createdAt: -1 }` on `Service` and `{ affectedServices: 1, detectedAt: -1 }` on `Incident`.
2. **Service Management, Impact Aggregation & Deletion Safety (`serviceService.js`, `serviceController.js`, `serviceRoutes.js`)**
   - `POST/GET/PATCH/DELETE /api/services` and `GET /api/services/:id/incidents` (`ADMIN` for mutations, `ADMIN` & `ENGINEER` for reads).
   - Batched MongoDB `$unwind`/`$group` aggregation calculating `totalIncidents`, `activeIncidents`, `resolvedIncidents`, `criticalIncidents`, and `mostRecentIncident` without N+1 queries.
   - Safe deletion blocking `409 Conflict` when referenced by incidents.

---

## Stage 7 — Operational Analytics & MTTR Aggregation Engine (Completed)

### Implemented Scope
1. **Analytics Validators (`server/validators/analyticsValidators.js`)**
   - Strict UTC date parsing (`YYYY-MM-DD` boundary normalization and calendar validation), `startDate <= endDate` check, `severity`, and `serviceId` ObjectId validation.
2. **Aggregation Analytics Service & Endpoints (`analyticsService.js`, `analyticsController.js`, `analyticsRoutes.js`)**
   - `GET /api/analytics/dashboard`: single-pass `$facet` overview + indexed top-5 recent incidents.
   - `GET /api/analytics/mttr`: MongoDB aggregation computing average resolution minutes exclusively over valid resolved incidents (`resolvedAt >= detectedAt`).
   - `GET /api/analytics/severity`, `GET /api/analytics/status`, `GET /api/analytics/services` (`Service.aggregate` + `$lookup`), and `GET /api/analytics/trends` (UTC daily grouping).

---

## Stage 8 — Post-Mortem Management (Completed)

### Implemented Scope
1. **Model & Validators (`PostMortem.js`, `postMortemValidators.js`)**
   - Enforced `immutable: true` on `incident` & `createdBy` and added `{ createdAt: -1 }` index.
   - `z.strictObject` schemas rejecting protected/unknown fields and reusing UTC date bounds.
2. **Post-Mortem APIs & Incident Integration (`postMortemService.js`, `postMortemController.js`, `postMortemRoutes.js`, `incidentRoutes.js`, `incidentService.js`)**
   - `POST /api/incidents/:id/postmortem` & `GET /api/incidents/:id/postmortem` (strictly gated on `RESOLVED` incidents and 1-to-1 uniqueness).
   - `GET /api/postmortems`, `GET /api/postmortems/:id`, `PATCH /api/postmortems/:id` (ownership enforced: creator `ENGINEER` or any `ADMIN`).
   - Added `postMortemCompleted` indicator to incident list/detail responses.

---

## Stage 9 — Frontend Operational Dashboard & Workflows (Completed)

**Frontend Dependencies Added:** `react-router-dom`, `recharts`

### Implemented Scope
1. **Routing, API Client & Auth Context (`apiClient.js`, `AuthContext.jsx`, `ProtectedRoute.jsx`)**
   - Axios Bearer JWT request interceptor + `401` auto-logout response interceptor.
   - Login/Register pages (`ENGINEER`-only public signup), live session verification via `/api/auth/me`, and role-based UI guards (`ADMIN` vs `ENGINEER`).
   - Added `GET /api/users/assignable` backend option endpoint (`ADMIN` & `ENGINEER`) while keeping `GET /api/users` strictly `ADMIN`-only.
2. **Operational Dashboard & Recharts Analytics (`DashboardPage.jsx`)**
   - Live KPI cards (Total, Active, Resolved, SEV-1, Average MTTR), UTC date filter bar, Recharts status pie, severity stacked bar, daily trends line chart, service-wise breakdown, and recent incidents table.
3. **Incidents, Services, Post-Mortems & Users UI**
   - `IncidentsPage` + `IncidentDetailPage` (`IncidentFormModal`, permitted-only lifecycle transition bar, `LifecycleTimeline`), `ServicesPage` + `ServiceDetailPage`, `PostMortemsPage` + `PostMortemDetailPage`, and `ADMIN`-only `UsersPage`.

---

## Stage 10 — Testing, Security, Deployment & Documentation (Completed)

**Dev/Test Dependencies Added (client):** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`

### Implemented Scope
1. **Security Hardening & Runtime Configuration**
   - Multi-origin `CLIENT_ORIGIN` CORS allowlist validation, fail-fast `validateServerConfig()`, Helmet cross-origin policy, 100 KB body caps, recursive NoSQL/prototype key sanitization (`sanitizeMiddleware.js`), and zero-dependency sliding-window rate limiting (`rateLimitMiddleware.js`).
   - Route-level `React.lazy` code splitting + Vite `manualChunks` splitting (`vendor-react`, `vendor-charts`, `vendor-http`).
2. **Automated Testing & API Deliverables**
   - Backend Stage 10 security & data integrity suite (`server/tests/securityAndIntegrity.test.js`) alongside regression suites (`52` backend tests total).
   - Frontend Vitest + React Testing Library UI integration suite (`client/src/test/AppWorkflows.test.jsx`, `8` UI workflow tests).
   - Deployment manifests (`client/vercel.json`, `render.yaml`), workspace scripts (`package.json`), and Postman v2.1 collection (`docs/postman_collection.json`).
