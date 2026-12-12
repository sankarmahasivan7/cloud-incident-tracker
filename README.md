# Cloud Incident & Post-Mortem Tracker

**Tagline:** *From Production Failure to Actionable Engineering Insights.*

An operational full-stack MERN dashboard for DevOps and SRE teams to record production incidents, enforce structured incident lifecycle transitions, track impacted microservices, compute Mean Time to Resolution (MTTR) via MongoDB aggregation pipelines, and document blameless post-mortem reports.

---

## 1. Project Overview & Objectives

Modern distributed cloud systems inevitably experience production degradations and outages. Without a centralized operational system of record, teams struggle to maintain consistent severity classification, enforce clean incident lifecycle handoffs, measure resolution velocity accurately, and convert outages into durable preventive engineering actions.

**Cloud Incident & Post-Mortem Tracker** is built incrementally across Stages 1–10 as a production-grade MERN application with clean separation of concerns, strict backend validation, security hardening, role-based access control, and verifiable business logic.

### Project Objectives & Key Features
- **Operational Analytics & MTTR Engine**: MongoDB aggregation pipelines calculating Total, Active, Investigating, Mitigated, Resolved, and Critical (`SEV-1`) counts plus overall Mean Time to Resolution (excluding unresolved or invalid timestamps), daily UTC trends, and service-level impact metrics.
- **Incident Management & Lifecycle State Machine**: Strict `INVESTIGATING -> MITIGATED -> RESOLVED` transitions enforced atomically on the backend (`findOneAndUpdate`), server-stamped UTC timestamps, and immutable chronological audit trails.
- **Microservice Registry & Service Impact**: Register `PRODUCTION`/`STAGING`/`DEVELOPMENT` services (`ADMIN`-controlled writes), inspect per-service incident history, and block deletion of services referenced by incidents (`409 Conflict`).
- **Blameless Post-Mortem Archive**: Strict 1-to-1 reports restricted to `RESOLVED` incidents (`ADMIN` or creator edits only) documenting summary, root cause, business impact, resolution steps, lessons learned, and preventive actions.
- **Role-Based Access & Security Hardening**: `bcryptjs` password hashing, `HS256` JWT verification, `ADMIN`/`ENGINEER` RBAC, Zod strict schemas, NoSQL key sanitization, Helmet headers, multi-origin CORS allowlist, and rate limiting.

---

## 2. Problem Statement

DevOps and platform engineering teams frequently rely on ad-hoc chat threads, spreadsheets, and disconnected documents during outages. This leads to:

- Unclear incident ownership and inconsistent severity triage (`SEV-1` to `SEV-4`).
- Illegal or untracked status jumps (e.g., closing incidents without mitigation or reopening resolved incidents inconsistently).
- Missing linkage between outages and affected microservices.
- Manual, error-prone MTTR calculations that accidentally skew metrics with unresolved incidents.
- Lost institutional knowledge when post-mortems are skipped or unstructured.

This platform addresses those gaps with an enforced lifecycle state machine, automated database-level MTTR analytics, microservice association, and structured post-mortem records.

---

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React.js (`v18.3`), Vite (`v6.0`), Tailwind CSS, React Router (`react-router-dom`), Axios, Recharts |
| **Backend** | Node.js, Express.js (`v4.21`), REST APIs, `bcryptjs`, JWT (`jsonwebtoken`), Helmet, Rate Limiting, CORS |
| **Database** | MongoDB Atlas, Mongoose ODM (`v9.13`) |
| **Validation** | Zod (`v4.6`), Mongoose Schema Validation, NoSQL Key Sanitization |
| **Testing & Tooling** | Node.js Test Runner (`node:test`), Vitest, React Testing Library, jsdom, Postman (`docs/postman_collection.json`), Git, GitHub, Vercel & Render configs |

---

## 4. Architecture & Folder Structure

```text
cloud-incident-tracker/
├── .gitignore
├── CODE0_ACTIVITY_REPORT.md
├── package.json
├── render.yaml
├── README.md
├── ROADMAP.md
├── docs/
│   ├── SCREENSHOT_AND_DEMO_GUIDE.md
│   └── postman_collection.json
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       │   ├── common/
│       │   ├── incidents/
│       │   ├── layout/
│       │   ├── postmortems/
│       │   ├── routes/
│       │   └── services/
│       ├── context/
│       │   └── AuthContext.jsx
│       ├── hooks/
│       │   └── useAuth.js
│       ├── layouts/
│       │   ├── AuthLayout.jsx
│       │   └── DashboardLayout.jsx
│       ├── pages/
│       │   ├── DashboardPage.jsx
│       │   ├── IncidentDetailPage.jsx
│       │   ├── IncidentsPage.jsx
│       │   ├── LoginPage.jsx
│       │   ├── NotFoundPage.jsx
│       │   ├── PostMortemDetailPage.jsx
│       │   ├── PostMortemsPage.jsx
│       │   ├── RegisterPage.jsx
│       │   ├── ServiceDetailPage.jsx
│       │   ├── ServicesPage.jsx
│       │   └── UsersPage.jsx
│       ├── services/
│       │   ├── analyticsService.js
│       │   ├── apiClient.js
│       │   ├── authService.js
│       │   ├── healthService.js
│       │   ├── incidentService.js
│       │   ├── postMortemService.js
│       │   ├── serviceRegistryService.js
│       │   └── userService.js
│       ├── test/
│       │   ├── AppWorkflows.test.jsx
│       │   └── setupTests.js
│       └── utils/
│           ├── constants.js
│           └── formatters.js
└── server/
    ├── .env.example
    ├── app.js
    ├── package.json
    ├── server.js
    ├── config/
    │   ├── db.js
    │   └── env.js
    ├── controllers/
    │   ├── analyticsController.js
    │   ├── authController.js
    │   ├── healthController.js
    │   ├── incidentController.js
    │   ├── postMortemController.js
    │   ├── serviceController.js
    │   └── userController.js
    ├── middleware/
    │   ├── authMiddleware.js
    │   ├── errorMiddleware.js
    │   ├── rateLimitMiddleware.js
    │   ├── sanitizeMiddleware.js
    │   └── validateMiddleware.js
    ├── models/
    │   ├── Incident.js
    │   ├── PostMortem.js
    │   ├── Service.js
    │   ├── User.js
    │   └── index.js
    ├── routes/
    │   ├── analyticsRoutes.js
    │   ├── authRoutes.js
    │   ├── healthRoutes.js
    │   ├── incidentRoutes.js
    │   ├── postMortemRoutes.js
    │   ├── serviceRoutes.js
    │   └── userRoutes.js
    ├── services/
    │   ├── analyticsService.js
    │   ├── authService.js
    │   ├── incidentLifecycleService.js
    │   ├── incidentService.js
    │   ├── postMortemService.js
    │   ├── serviceService.js
    │   └── userService.js
    ├── tests/
    │   ├── analytics.test.js
    │   ├── auth.test.js
    │   ├── incident.test.js
    │   ├── incidentLifecycle.test.js
    │   ├── postMortem.test.js
    │   ├── securityAndIntegrity.test.js
    │   └── service.test.js
    ├── utils/
    │   ├── ApiError.js
    │   ├── asyncHandler.js
    │   ├── escapeRegex.js
    │   ├── generateIncidentId.js
    │   ├── incidentLifecycle.js
    │   ├── incidentPopulate.js
    │   ├── jwt.js
    │   ├── seedAdmin.js
    │   ├── seedSampleData.js
    │   └── userFormatter.js
    └── validators/
        ├── analyticsValidators.js
        ├── authValidators.js
        ├── commonValidators.js
        ├── incidentValidators.js
        ├── postMortemValidators.js
        ├── serviceValidators.js
        └── userValidators.js
```

### Architectural & Security Highlights

- **Fail-Fast Configuration & Database Initialization**: `server/server.js` invokes `validateServerConfig()` and `connectDatabase()` before calling `server.listen()`, aborting boot immediately if `MONGODB_URI`, `JWT_SECRET`, or production `CLIENT_ORIGIN` settings are invalid.
- **Security Hardening**: Helmet HTTP security headers, strict multi-origin CORS allowlist enforcement (`env.clientOrigins`), 100 KB request payload caps, recursive `$`/`.`/prototype key stripping (`sanitizeMiddleware.js`), sliding-window IP rate limiting (`authRateLimiter` & `apiRateLimiter`), and strict Zod request schemas.
- **Separation of Concerns**: Express `app.js` is decoupled from `server.js` lifecycle/shutdown handlers, with input schemas in `validators/`, auth/RBAC/sanitization in `middleware/`, and business rules in `services/`.
- **Frontend Code Splitting & Proxy Readiness**: `App.jsx` lazy-loads protected pages (`React.lazy` + `Suspense`) and `vite.config.js` splits vendor chunks (`vendor-react`, `vendor-charts`, `vendor-http`), while forwarding `/api` during dev or respecting `VITE_API_BASE_URL` in production.

---

## 5. Authentication & Role-Based Authorization (Stage 3)

### Authentication Architecture & JWT Workflow

1. **Public Registration (`POST /api/auth/register`)**:
   - Validates `name`, `email`, and password complexity via Zod (`registerSchema`).
   - Explicitly denies attempts to specify non-`ENGINEER` roles (`403 Forbidden`) and hardcodes `role: ENGINEER` in `authService.registerUser`.
   - Hashes the password with `bcryptjs` (12 salt rounds) inside `User` `pre('save')` and issues an `HS256` JWT containing `{ userId, role }` with `issuer: 'cloud-incident-tracker'` and `expiresIn: JWT_EXPIRES_IN`.
2. **Login (`POST /api/auth/login`)**:
   - Queries the user with `.select('+password')`, normalizes timing when an email does not exist, compares bcrypt hashes, and returns `{ user, token }` without password hashes.
   - Returns identical `401 Invalid email or password` responses for unknown emails and wrong passwords.
3. **Request Verification (`authenticate` in `server/middleware/authMiddleware.js`)**:
   - Extracts `Authorization: Bearer <token>`, verifies signature/issuer/expiration with pinned `HS256`, validates `decoded.userId`, queries live user state from MongoDB (preventing deleted users or stale role claims from retaining access), attaches sanitized `req.user`, and sets `Cache-Control: no-store`.
4. **Role-Based Authorization (`authorizeRoles(...roles)`)**:
   - Enforces backend RBAC on protected endpoints, returning `401` when unauthenticated and `403` when authenticated without required permissions.

### User Roles & Permissions

| Role | Permissions |
| --- | --- |
| **`ADMIN`** | View own profile (`GET /api/auth/me`), list all registered users (`GET /api/users`), promote/demote other users' roles (`PATCH /api/users/:id/role`, self-role modification blocked with `403`), and access incident/service/analytics/post-mortem workflows. |
| **`ENGINEER`** | Register/login, view own profile (`GET /api/auth/me`), fetch minimal assignable engineer options (`GET /api/users/assignable`), and access authorized incident/service/analytics/post-mortem workflows. Blocked from administrative user-management endpoints (`GET /api/users`, `PATCH /api/users/:id/role` return `403 Forbidden`). |

### Available Authentication & User Endpoints

| Method & Endpoint | Access | Validation / Security Rules |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Zod body validation; strong password required; enforces `ENGINEER` default role; rejects `ADMIN` self-assignment (`403`); duplicate email returns `409`. |
| `POST /api/auth/login` | Public | Zod email & password presence validation; generic `401` on invalid credentials; returns signed JWT and sanitized user. |
| `GET /api/auth/me` | Authenticated (`ADMIN`, `ENGINEER`) | Requires valid Bearer JWT; returns `{ id, name, email, role, createdAt, updatedAt }`. |
| `GET /api/users/assignable` | Authenticated (`ADMIN`, `ENGINEER`) | Requires valid Bearer JWT; returns only `{ id, name, role }` (omitting emails and password hashes) for incident assignment dropdowns. |
| `GET /api/users` | `ADMIN` only | Requires valid Bearer JWT + `ADMIN` role; lists full sanitized users without password hashes. |
| `PATCH /api/users/:id/role` | `ADMIN` only | Validates ObjectId `:id` and `role` (`ADMIN` \| `ENGINEER`); prevents self-role changes (`403`); returns `404` for unknown user IDs. |

---

## 6. Incident Management REST APIs (Stage 4)

Authenticated users (`ADMIN` and `ENGINEER`) can create, query, inspect, and update incident details, while `ADMIN` users have exclusive permission to delete eligible incidents.

### Authorization Rules

| Endpoint | `ENGINEER` | `ADMIN` | Unauthenticated |
| --- | --- | --- | --- |
| `POST /api/incidents` | Allowed | Allowed | `401 Unauthorized` |
| `GET /api/incidents` | Allowed | Allowed | `401 Unauthorized` |
| `GET /api/incidents/:id` | Allowed | Allowed | `401 Unauthorized` |
| `PATCH /api/incidents/:id` | Allowed | Allowed | `401 Unauthorized` |
| `DELETE /api/incidents/:id` | `403 Forbidden` | Allowed *(blocked if post-mortem exists -> `409`)* | `401 Unauthorized` |

### Endpoint Reference

#### 1. `POST /api/incidents` — Create Incident

- Generates a unique `incidentId` (`INC-YYYYMMDD-XXXXXX`), sets initial `status` to `INVESTIGATING`, assigns `reportedBy` from `req.user.id`, and stamps `detectedAt`/`createdAt`.
- Validates that all `affectedServices` IDs exist and `assignedTo` (if provided) exists.
- Uses strict schema validation (`z.strictObject`), rejecting client-supplied `incidentId`, `reportedBy`, `status`, `detectedAt`, `mitigatedAt`, `resolvedAt`, or timestamps.

**Request Example:**

```json
{
  "title": "API Gateway 502 spike in us-east-1",
  "description": "Upstream TLS connection resets observed across ingress nodes.",
  "severity": "SEV-1",
  "affectedServices": ["676000000000000000000001"],
  "assignedTo": "676000000000000000000002"
}
```

**Success Response (`201 Created`):**

```json
{
  "success": true,
  "message": "Incident created successfully",
  "data": {
    "incident": {
      "_id": "676000000000000000000010",
      "incidentId": "INC-20261212-A3F9B2",
      "title": "API Gateway 502 spike in us-east-1",
      "description": "Upstream TLS connection resets observed across ingress nodes.",
      "severity": "SEV-1",
      "status": "INVESTIGATING",
      "affectedServices": [
        {
          "_id": "676000000000000000000001",
          "name": "api-gateway",
          "description": "Public API edge gateway",
          "environment": "PRODUCTION",
          "owner": "Platform Team"
        }
      ],
      "reportedBy": {
        "_id": "676000000000000000000003",
        "name": "OnCall Engineer",
        "email": "eng@example.com",
        "role": "ENGINEER"
      },
      "assignedTo": {
        "_id": "676000000000000000000002",
        "name": "Responder Engineer",
        "email": "responder@example.com",
        "role": "ENGINEER"
      },
      "detectedAt": "2026-12-12T00:00:00.000Z",
      "mitigatedAt": null,
      "resolvedAt": null,
      "createdAt": "2026-12-12T00:00:00.000Z",
      "updatedAt": "2026-12-12T00:00:00.000Z"
    }
  }
}
```

#### 2. `GET /api/incidents` — List, Filter, Search & Paginate Incidents

**Supported Query Parameters:**

| Query Param | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | Integer (`1..10000`) | `1` | 1-based page number |
| `limit` | Integer (`1..100`) | `10` | Page size (bounded to prevent unbounded queries) |
| `severity` | `SEV-1` \| `SEV-2` \| `SEV-3` \| `SEV-4` | — | Filter by severity level |
| `status` | `INVESTIGATING` \| `MITIGATED` \| `RESOLVED` | — | Filter by lifecycle status |
| `service` *(or `serviceId`)* | MongoDB ObjectId | — | Filter by affected microservice ID |
| `assignedTo` | MongoDB ObjectId | — | Filter by assigned engineer user ID |
| `search` | String (max 100 chars) | — | Case-insensitive literal substring search across `title` and `incidentId` |
| `sortOrder` | `desc` \| `asc` | `desc` | Sort direction by `createdAt` |

**Success Response (`200 OK`):**

```json
{
  "success": true,
  "count": 1,
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPrevPage": false
  },
  "data": {
    "incidents": []
  }
}
```

#### 3. `GET /api/incidents/:id` — Retrieve Incident Details

- Validates `:id` as a MongoDB ObjectId (`400` if invalid).
- Populates `affectedServices`, `reportedBy`, and `assignedTo` references (`404` if not found).

#### 4. `PATCH /api/incidents/:id` — Update Incident Details

- Allows partial updates to `title`, `description`, `severity`, `affectedServices`, and `assignedTo` (supports `null` to unassign).
- Rejects protected/lifecycle fields (`status`, `incidentId`, `reportedBy`, `detectedAt`, `mitigatedAt`, `resolvedAt`, `createdAt`, `updatedAt`) and unknown keys (`400`).

#### 5. `DELETE /api/incidents/:id` — Delete Eligible Incident (`ADMIN` only)

- Returns `403 Forbidden` for `ENGINEER` users.
- Returns `404 Not Found` if the incident does not exist.
- Returns `409 Conflict` if a `PostMortem` already exists for the incident; never cascades/deletes related records.

### Error Response Examples

```json
// 400 Validation Failed (e.g., invalid severity, protected field, or direct status change)
{
  "success": false,
  "message": "Validation failed",
  "details": [
    { "field": "request", "message": "Unrecognized key: \"status\"" }
  ]
}

// 404 Referenced Service / Missing Incident
{
  "success": false,
  "message": "One or more affected services do not exist",
  "details": { "missingServiceIds": ["676000000000000000000099"] }
}

// 409 Post-Mortem Exists
{
  "success": false,
  "message": "Cannot delete incident with an associated post-mortem report"
}
```

---

## 7. Incident Lifecycle Management & Activity History (Stage 5)

### Lifecycle State Machine

```text
  [ Created ]
       │
       ▼
┌───────────────┐   PATCH /:id/status    ┌───────────────┐   PATCH /:id/status    ┌───────────────┐
│ INVESTIGATING │ ─────────────────────► │   MITIGATED   │ ─────────────────────► │   RESOLVED    │
└───────────────┘  sets mitigatedAt UTC  └───────────────┘  sets resolvedAt UTC   └───────────────┘
                                                                                          │
                                                                                Terminal (no exits)
```

| Transition | Permitted? | HTTP Result |
| --- | --- | --- |
| `INVESTIGATING -> MITIGATED` | **Yes** | `200 OK` (sets `mitigatedAt`, appends history) |
| `MITIGATED -> RESOLVED` | **Yes** | `200 OK` (sets `resolvedAt`, appends history) |
| `INVESTIGATING -> RESOLVED` | No | `409 Conflict` |
| `MITIGATED -> INVESTIGATING` | No | `409 Conflict` |
| `RESOLVED -> INVESTIGATING` | No | `409 Conflict` |
| `RESOLVED -> MITIGATED` | No | `409 Conflict` |
| Same-state / repeated transitions | No | `409 Conflict` |

### Status Transition & History Endpoints

#### 1. `PATCH /api/incidents/:id/status` — Transition Lifecycle Status

- Requires Bearer JWT (`ADMIN` or `ENGINEER`).
- Validates `:id` as MongoDB ObjectId (`400`), `status` enum (`400`), and optional `comment` (non-empty string up to 1000 chars when provided, or `null`).
- Ignores any client-supplied timestamp fields (`mitigatedAt`, `resolvedAt`, `detectedAt`, `changedAt`).

**Request Example:**

```json
{
  "status": "MITIGATED",
  "comment": "Temporary mitigation deployed."
}
```

#### 2. `GET /api/incidents/:id/history` — Retrieve Activity History

- Requires Bearer JWT (`ADMIN` or `ENGINEER`).
- Returns `{ incidentId, currentStatus, history }` in chronological order with `changedBy` populated (`name`, `email`, `role`).
- Returns `history: []` (`200 OK`) for incidents without transitions, and `404` for missing incidents.

### Timestamp & Concurrency Guarantees

- **Server-Generated UTC Timestamps**: `detectedAt` is stamped on creation; `mitigatedAt` and `resolvedAt` are computed strictly on the server as monotonic UTC `Date`s (`>= detectedAt` and `>= mitigatedAt`) and never overwritten once set.
- **Single-Document Atomic Conditional Updates**: `incidentLifecycleService.js` executes `Incident.findOneAndUpdate` conditioned on `{ _id, status: expectedStatus, mitigatedAt: null / resolvedAt: null }`, simultaneously `$set`ting the new status/timestamp and `$push`ing the `statusHistory` subdocument. Because single-document updates are atomic across standalone MongoDB, replica sets, and Atlas clusters (requiring no multi-document transaction setup), simultaneous engineers racing to transition the same incident produce **at most one `200 OK` winner**, while losing requests receive **`409 Conflict`** with zero corrupted timestamps or duplicate history entries.

---

## 8. Microservice Management & Impact Analytics (Stage 6)

Authenticated teams can register, inspect, update, and safely manage microservices, query service-specific incident timelines, and track operational impact counts.

### Supported Environments

- `PRODUCTION` *(default if omitted)*
- `STAGING`
- `DEVELOPMENT`

### Authorization Rules

| Endpoint | `ENGINEER` | `ADMIN` | Unauthenticated |
| --- | --- | --- | --- |
| `POST /api/services` | `403 Forbidden` | Allowed | `401 Unauthorized` |
| `GET /api/services` | Allowed | Allowed | `401 Unauthorized` |
| `GET /api/services/:id` | Allowed | Allowed | `401 Unauthorized` |
| `GET /api/services/:id/incidents` | Allowed | Allowed | `401 Unauthorized` |
| `PATCH /api/services/:id` | `403 Forbidden` | Allowed | `401 Unauthorized` |
| `DELETE /api/services/:id` | `403 Forbidden` | Allowed *(blocked -> `409` if referenced by any incident)* | `401 Unauthorized` |

### Service Endpoints

- **`POST /api/services`** (`ADMIN`): Validates `name`, `description`, `environment` (`PRODUCTION` | `STAGING` | `DEVELOPMENT`), and `owner`; enforces case-insensitive uniqueness (`409` on duplicates).
- **`GET /api/services`**: Supports `page`, `limit` (`1..100`), `environment`, `search` (literal name search), `sortBy` (`createdAt` | `name`), and `sortOrder` (`desc` | `asc`). Attaches `impact` statistics for every service on the page via one batched MongoDB aggregation pipeline (zero N+1 queries).
- **`GET /api/services/:id`**: Returns service details plus live `impact` metrics.
- **`PATCH /api/services/:id`** (`ADMIN`): Partial updates to `name`, `description`, `environment`, `owner` while preventing duplicate service names (`409`).
- **`DELETE /api/services/:id`** (`ADMIN`): Checks `Incident.countDocuments({ affectedServices: id })` before deleting. If any incident references the service, returns `409 Conflict` with `{ referencingIncidentCount }` to preserve historical incident relationships rather than cascading or orphaning references.
- **`GET /api/services/:id/incidents`**: Returns paginated incidents affecting the service, supporting `severity`, `status`, and `sortOrder` (`desc` | `asc` on `detectedAt`) using concise lean projections without unnecessary nested population.

### Service Impact Information

Computed via `Incident.aggregate` (`$match` -> `$unwind` -> `$match` -> `$sort` -> `$group`):
- `totalIncidents`: Total incidents impacting the service.
- `activeIncidents`: Incidents in `INVESTIGATING` or `MITIGATED` status.
- `resolvedIncidents`: Incidents in `RESOLVED` status.
- `criticalIncidents`: `SEV-1` incidents impacting the service.
- `mostRecentIncident`: Latest incident summary (`_id`, `incidentId`, `title`, `severity`, `status`, `detectedAt`) or `null` when none exist.

---

## 9. Operational Analytics & MTTR Engine (Stage 7)

All operational metrics are computed dynamically inside MongoDB aggregation pipelines (`server/services/analyticsService.js`) rather than loading full collections into Node.js memory. All `/api/analytics/*` routes require authentication (`ADMIN` and `ENGINEER`).

### MTTR Formula & Guardrails

$$\text{MTTR (minutes)} = \frac{\sum (\text{resolvedAt} - \text{detectedAt})}{N_{\text{valid resolved}}}$$

- Includes **only** incidents where `status === "RESOLVED"`, both `detectedAt` and `resolvedAt` are valid BSON `Date` values, and `resolvedAt >= detectedAt`.
- Unresolved incidents (`INVESTIGATING`, `MITIGATED`), missing timestamps, and negative durations (`resolvedAt < detectedAt`) are excluded directly in the `$match` / `$cond` aggregation stage.
- Returns `mttrMinutes: null` and `resolvedIncidentsCount: 0` when zero valid resolved incidents match, eliminating division-by-zero risks.

### Shared Query Filters (UTC)

Every analytics endpoint supports optional consistent filtering validated by `analyticsFilterQuerySchema`:
- `startDate`: `YYYY-MM-DD` (normalized to `00:00:00.000Z`) or ISO-8601 UTC datetime.
- `endDate`: `YYYY-MM-DD` (normalized to `23:59:59.999Z`) or ISO-8601 UTC datetime.
- `severity`: `SEV-1` | `SEV-2` | `SEV-3` | `SEV-4`.
- `serviceId` *(or `service`)*: Valid MongoDB ObjectId.
- Rejects calendar-invalid dates (e.g., `2026-02-30`), `startDate > endDate`, invalid severities, and malformed ObjectIds with `400 Invalid query parameters`.

### Analytics Endpoints

| Endpoint | Aggregation Strategy & Returned Data |
| --- | --- |
| `GET /api/analytics/dashboard` | Single-pass `$facet` (`summary`, `mttr`, `bySeverity`, `byStatus`) + parallel indexed top-5 `recentIncidents` query. |
| `GET /api/analytics/mttr` | `$match` valid resolved incidents -> `$group` count & total duration -> returns `mttrMinutes`, `resolvedIncidentsCount`, `totalResolutionMinutes`, `unit: "minutes"`. |
| `GET /api/analytics/severity` | `$group` by `severity` across `SEV-1`..`SEV-4` returning `totals`, active/resolved counts, and `averageResolutionMinutes`. |
| `GET /api/analytics/status` | `$group` by `status` (`INVESTIGATING`, `MITIGATED`, `RESOLVED`) with safe `percentage` (`0` when total is `0`). |
| `GET /api/analytics/services` | `Service.aggregate` with indexed `$lookup` on `Incident.affectedServices` so services with zero incidents remain included with `0` counts and `null` average resolution duration. |
| `GET /api/analytics/trends` | Groups incidents by UTC day (`$dateToString` `%Y-%m-%d` on `detectedAt`) sorted chronologically (`date` ascending), defaulting to the trailing 30 UTC days when bounds are omitted. |

### Example Responses

```json
// GET /api/analytics/mttr
{
  "success": true,
  "data": {
    "filters": {
      "startDate": null,
      "endDate": null,
      "severity": null,
      "serviceId": null
    },
    "mttrMinutes": 90,
    "resolvedIncidentsCount": 3,
    "totalResolutionMinutes": 270,
    "unit": "minutes"
  }
}
```

```json
// GET /api/analytics/trends?startDate=2026-12-10&endDate=2026-12-12
{
  "success": true,
  "data": {
    "filters": {
      "startDate": "2026-12-10T00:00:00.000Z",
      "endDate": "2026-12-12T23:59:59.999Z",
      "severity": null,
      "serviceId": null
    },
    "count": 3,
    "trends": [
      { "date": "2026-12-10", "totalIncidents": 2, "resolvedIncidents": 2, "activeIncidents": 0 },
      { "date": "2026-12-11", "totalIncidents": 2, "resolvedIncidents": 1, "activeIncidents": 1 },
      { "date": "2026-12-12", "totalIncidents": 1, "resolvedIncidents": 0, "activeIncidents": 1 }
    ]
  }
}
```

---

## 10. Post-Mortem Management (Stage 8)

Engineering teams document post-incident analysis, business impact, and preventive action items strictly for `RESOLVED` incidents in a 1-to-1 relationship.

### Required Request Fields (`POST /api/incidents/:id/postmortem`)

| Field | Constraints | Description |
| --- | --- | --- |
| `summary` | String (`10..5000`) | High-level executive and technical summary |
| `rootCause` | String (`10..5000`) | Primary technical root cause |
| `businessImpact` | String (`5..3000`) | Customer/SLA/business impact |
| `resolutionSteps` | String (`5..5000`) | Mitigation and permanent recovery actions taken |
| `lessonsLearned` | String (`5..5000`) | Key insights gained during the incident |
| `preventiveActions` | String (`5..5000`) | Concrete follow-up safeguards and action items |

Protected fields (`incident`, `createdBy`, `createdAt`, `updatedAt`) are rejected on client payloads (`z.strictObject` + schema `immutable: true`).

### Authorization & Integrity Rules

| Operation | `ENGINEER` | `ADMIN` | Unauthenticated |
| --- | --- | --- | --- |
| `POST /api/incidents/:id/postmortem` | Permitted *(only on `RESOLVED` incidents)* | Permitted *(only on `RESOLVED` incidents)* | `401 Unauthorized` |
| `GET /api/postmortems` | Permitted | Permitted | `401 Unauthorized` |
| `GET /api/postmortems/:id` | Permitted | Permitted | `401 Unauthorized` |
| `GET /api/incidents/:id/postmortem` | Permitted | Permitted | `401 Unauthorized` |
| `PATCH /api/postmortems/:id` | Permitted **only if report creator** (`403` otherwise) | Permitted on any report | `401 Unauthorized` |
| `DELETE /api/postmortems/:id` | Not supported (`404`) | Not supported (`404`) | `404` |

- **Resolved-Only Gate**: Creating a post-mortem on `INVESTIGATING` or `MITIGATED` incidents returns `409 Conflict`.
- **1-to-1 Uniqueness**: `PostMortem.incident` has a `unique: true` MongoDB index + pre-create check, returning `409 Conflict` on sequential or concurrent duplicate submissions.
- **Incident Integration**: `GET /api/incidents` and `GET /api/incidents/:id` include `postMortemCompleted` (plus `postMortemId` on detail view) using lightweight index lookups (`PostMortem.find({ incident: { $in } }).select('incident')`).

### Example Request & Response

```json
// POST /api/incidents/:id/postmortem
{
  "summary": "Connection pool exhaustion caused elevated 503 responses across edge nodes.",
  "rootCause": "Unbounded database connection retries saturated primary PostgreSQL pool.",
  "businessImpact": "14% of checkout API calls failed between 01:00 and 01:45 UTC.",
  "resolutionSteps": "Applied connection pool cap, restarted API pods, and drained queue.",
  "lessonsLearned": "Need automated pool saturation alerts and circuit-breaker thresholds.",
  "preventiveActions": "Add maxPoolSize limits, backoff jitter, and synthetic canary alarms."
}
```

```json
// 201 Created
{
  "success": true,
  "message": "Post-mortem report created successfully",
  "data": {
    "postMortem": {
      "_id": "676000000000000000000050",
      "incident": {
        "_id": "676000000000000000000010",
        "incidentId": "INC-20261210-A3F9B2",
        "title": "Checkout DB pool exhaustion",
        "severity": "SEV-1",
        "status": "RESOLVED",
        "affectedServices": ["676000000000000000000001"],
        "detectedAt": "2026-12-10T01:00:00.000Z",
        "resolvedAt": "2026-12-10T01:45:00.000Z"
      },
      "summary": "Connection pool exhaustion caused elevated 503 responses across edge nodes.",
      "rootCause": "Unbounded database connection retries saturated primary PostgreSQL pool.",
      "businessImpact": "14% of checkout API calls failed between 01:00 and 01:45 UTC.",
      "resolutionSteps": "Applied connection pool cap, restarted API pods, and drained queue.",
      "lessonsLearned": "Need automated pool saturation alerts and circuit-breaker thresholds.",
      "preventiveActions": "Add maxPoolSize limits, backoff jitter, and synthetic canary alarms.",
      "createdBy": {
        "_id": "676000000000000000000003",
        "name": "Author Engineer",
        "email": "eng1@example.com",
        "role": "ENGINEER"
      },
      "createdAt": "2026-12-12T00:00:00.000Z",
      "updatedAt": "2026-12-12T00:00:00.000Z"
    }
  }
}
```

---

## 11. Database Architecture & Models

### Connectivity (`server/config/db.js`)

- Uses Mongoose with `MONGODB_URI` loaded via `server/config/env.js`.
- Enforces `serverSelectionTimeoutMS: 5000` to surface unreachable clusters promptly.
- Emits safe lifecycle logs (`connected`, `error`, `disconnected`) without logging connection strings or credentials.
- Exposes `disconnectDatabase()` for graceful `SIGINT`/`SIGTERM` shutdown and `getDatabaseStatus()` for non-sensitive health reporting in `GET /api/health`.

### Model Descriptions (`server/models/`)

1. **`User` (`server/models/User.js`)**
   - **Fields**: `name`, `email` (unique, lowercase, email-regex validated), `password` (min 8 chars, `select: false`, hashed via `bcryptjs` with 12 salt rounds in `pre('save')`), `role` (`ADMIN` | `ENGINEER`, default `ENGINEER`), `createdAt`, `updatedAt`.
   - **Security**: `toJSON` and `toObject` transforms strip `password` and `__v` so password hashes are never leaked even on `.create()` responses. Exposes `comparePassword(candidatePassword)`.
   - **Indexes**: Unique index on `email`; index on `role`.

2. **`Service` (`server/models/Service.js`)**
   - **Fields**: `name` (unique, trimmed), `description`, `environment` (`PRODUCTION` | `STAGING` | `DEVELOPMENT`, default `PRODUCTION`), `owner`, `createdAt`, `updatedAt`.
   - **Virtuals**: `incidents` referencing `Incident.affectedServices`.
   - **Indexes**: Unique index on `name`; compound index on `{ environment: 1, name: 1 }`; index on `{ createdAt: -1 }`.

3. **`Incident` (`server/models/Incident.js`)**
   - **Fields**: `incidentId` (unique immutable `INC-YYYYMMDD-XXXXXX` generated via schema `default` + `generateIncidentId`), `title`, `description`, `severity` (`SEV-1`..`SEV-4`), `status` (`INVESTIGATING` | `MITIGATED` | `RESOLVED`, default `INVESTIGATING`), `affectedServices` (`ObjectId[]` ref `Service`, minimum 1 required), `reportedBy` (`ObjectId` ref `User`), `assignedTo` (`ObjectId` ref `User`, nullable), `detectedAt`, `mitigatedAt`, `resolvedAt`, `statusHistory` (embedded array of `{ previousStatus, newStatus, changedBy, changedAt, comment }`), `createdAt`, `updatedAt`.
   - **Validation**: Enforces valid enums, non-empty `affectedServices`, and chronological consistency (`mitigatedAt >= detectedAt`, `resolvedAt >= detectedAt` and `>= mitigatedAt`).
   - **Indexes**: Unique index on `incidentId`; indexes on `severity`, `status`, `detectedAt`, `createdAt`, `reportedBy`, `assignedTo`, `{ status: 1, severity: 1, detectedAt: -1 }`, `{ affectedServices: 1, status: 1 }`, and `{ affectedServices: 1, detectedAt: -1 }`.

4. **`PostMortem` (`server/models/PostMortem.js`)**
   - **Fields**: `incident` (unique immutable `ObjectId` ref `Incident`), `summary`, `rootCause`, `businessImpact`, `resolutionSteps`, `lessonsLearned`, `preventiveActions`, `createdBy` (immutable `ObjectId` ref `User`), `createdAt`, `updatedAt`.
   - **Constraints & Indexes**: Unique index on `incident` (strict 1-to-1 relationship per incident); indexes on `{ createdBy: 1, createdAt: -1 }` and `{ createdAt: -1 }`.

### Database Relationships

- **User -> Incidents (`1 : N`)**: One user can report multiple incidents (`Incident.reportedBy`) and be assigned to multiple incidents (`Incident.assignedTo`).
- **Incident <-> Services (`M : N`)**: One incident can impact multiple microservices (`Incident.affectedServices`), and one microservice can appear across multiple incidents (`Service.incidents` virtual).
- **Incident <-> PostMortem (`1 : 1`)**: One incident can have at most one post-mortem (`PostMortem.incident` unique reference; `Incident.postMortem` virtual).

---

## 12. React Frontend & Integration (Stage 9)

The React SPA (`client/`) provides a dark cloud-operations dashboard wired directly to the Express REST API through `client/src/services/apiClient.js`.

### Frontend Pages & Features

| Route | Page | Key Capabilities |
| --- | --- | --- |
| `/login` | `LoginPage` | Email/password sign-in, backend validation feedback, redirect back to requested route. |
| `/register` | `RegisterPage` | Public `ENGINEER` registration with password complexity validation (never allows `ADMIN` selection). |
| `/dashboard` | `DashboardPage` | Live KPI cards (Total, Active, Resolved, SEV-1, Average MTTR), UTC date filters, Recharts Status Donut, Severity Stacked Bar, Daily Trends Line Chart, Service-Wise Stats, and Recent Incidents. |
| `/incidents` | `IncidentsPage` | Search (`title` / `incidentId`), severity/status/microservice filters, pagination, and incident creation modal. |
| `/incidents/:id` | `IncidentDetailPage` | Full details, edit modal, permitted-only lifecycle transition button (`INVESTIGATING -> MITIGATED -> RESOLVED`) with optional comment, visual UTC lifecycle timeline, post-mortem CTA (when `RESOLVED`), and `ADMIN`-only delete. |
| `/services` | `ServicesPage` | Microservice directory, environment filter, name search, live impact counts, and `ADMIN`-only create/edit/delete modals. |
| `/services/:id` | `ServiceDetailPage` | Service details, impact KPI cards, most recent incident banner, and filterable service incident history sorted by detection date. |
| `/postmortems` | `PostMortemsPage` | Paginated post-mortem archive with UTC date filters and creation modal restricted to `RESOLVED` incidents without reports. |
| `/postmortems/:id` | `PostMortemDetailPage` | 6-section report viewer, creator/incident summary, and ownership-gated Edit action (`ADMIN` or creator). |
| `/users` | `UsersPage` | `ADMIN`-only route & sidebar item to view registered users and update roles (`ADMIN` <-> `ENGINEER`, blocking self-modification). |

### Frontend Authentication Workflow & Security Trade-offs

1. `POST /api/auth/login` or `POST /api/auth/register` returns a signed Bearer JWT.
2. `AuthContext` stores the JWT in `localStorage` (`cit_auth_token`) and calls `GET /api/auth/me` on startup to verify token validity and fetch live `user.role` from the server.
3. The Axios request interceptor attaches `Authorization: Bearer <token>`, and the response interceptor automatically clears invalid/expired tokens on `401` and resets session state.
4. **Security Trade-offs**: Using `localStorage` avoids modifying the backend's stateless Bearer JWT contract and preserves sessions across reloads, but leaves tokens accessible to client-side JavaScript if XSS were introduced. This is mitigated via React's default output escaping, Helmet security headers, short token lifetimes (`JWT_EXPIRES_IN`), and server-verified RBAC on every request. Migrating to `HttpOnly; Secure; SameSite=Strict` cookies is a straightforward future hardening option.

---

## 13. Environment Variable Configuration

### Backend (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | Runtime environment (`development`, `production`, `test`) |
| `PORT` | No | `5000` | HTTP port for the Express server |
| `CLIENT_ORIGIN` | **Yes in prod** | `http://localhost:5173` | Comma-separated allowed CORS origins (e.g., `https://your-app.vercel.app,http://localhost:5173`) |
| `TRUST_PROXY` | No | `false` (`true` in prod) | Enables `trust proxy` for accurate IP rate limiting behind Render's proxy |
| `MONGODB_URI` | **Yes** | — | MongoDB Atlas (or local MongoDB) connection string |
| `JWT_SECRET` | **Yes** | — | Strong signing secret (`>= 32` characters required in production) |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiration duration (e.g., `15m`, `1h`, `1d`) |
| `RATE_LIMIT_API_WINDOW_MS` | No | `60000` | General `/api` rate-limit window in milliseconds |
| `RATE_LIMIT_API_MAX` | No | `300` | Maximum `/api` requests per window per IP |
| `RATE_LIMIT_AUTH_WINDOW_MS` | No | `900000` | Login/register rate-limit window in milliseconds (`15` min) |
| `RATE_LIMIT_AUTH_MAX` | No | `20` | Maximum login/register attempts per window per IP |
| `ADMIN_NAME` | For `seed:admin` | — | Display name for the initial bootstrap `ADMIN` account |
| `ADMIN_EMAIL` | For `seed:admin` | — | Email address for the initial bootstrap `ADMIN` account |
| `ADMIN_PASSWORD` | For `seed:admin` | — | Strong password for the initial bootstrap `ADMIN` account |

### Frontend (`client/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `/api` | Backend REST API base URL |

---

## 14. MongoDB Atlas Setup, Admin Bootstrap & Running Locally

### MongoDB Atlas Setup

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a project and free-tier (`M0`) cluster.
2. Under **Database Access**, create a database user with read/write permissions (`readWriteAnyDatabase` or scoped to `cloud-incident-tracker`) and store the generated password securely.
3. Under **Network Access**, add your development IP address (or temporary allowlist `0.0.0.0/0` for assessment testing only).
4. Click **Connect -> Drivers**, copy the Node.js SRV connection string, and place it into `server/.env` as `MONGODB_URI` (include the database name `/cloud-incident-tracker` before `?retryWrites=true&w=majority`).
5. Never commit `server/.env` or real credentials to Git.

### Prerequisites

- Node.js `v20+` (verified with `v24.16.0`)
- npm `v10+` (verified with `11.13.0`)
- MongoDB Atlas URI (or local MongoDB server)

### 1. Configure Environment Variables

Create local `.env` files from the provided templates:

```bash
# Backend
cp server/.env.example server/.env

# Frontend
cp client/.env.example client/.env
```

Update `MONGODB_URI` inside `server/.env` with your MongoDB Atlas connection string.

### 2. Install Dependencies

```bash
# Backend dependencies
cd server
npm install

# Frontend dependencies
cd ../client
npm install
```

### 3. Bootstrap the Initial Admin Account (and Optional Demo Data)

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `server/.env` (meeting password strength requirements: 8+ chars with uppercase, lowercase, number, and symbol), then run:

```bash
npm run seed:admin
```

This script reads credentials exclusively from environment variables and safely skips creation if an `ADMIN` account already exists.

*(Optional)* To populate sample microservices, multi-stage incidents, and blameless post-mortem reports into your database for dashboard exploration:

```bash
npm run seed:demo
```

### 4. Run the Development Servers

Start the backend API and frontend dev server in separate terminals:

```bash
# Terminal 1 - Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 - Frontend App (http://localhost:5173)
cd client
npm run dev
```

### 5. Verify Health, Authentication & Incident Endpoints

```bash
# Health check
curl http://localhost:5000/api/health

# Register an engineer account
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane SRE","email":"jane@example.com","password":"StrongPassword!2026"}'

# Login and obtain JWT
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"StrongPassword!2026"}'

# Fetch current user profile
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Create an incident (replace <SERVICE_ID> with an existing Service ObjectId)
curl -X POST http://localhost:5000/api/incidents \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Gateway 502 spike","description":"Upstream connection resets across ingress pods.","severity":"SEV-1","affectedServices":["<SERVICE_ID>"]}'

# List incidents with pagination & filters
curl "http://localhost:5000/api/incidents?page=1&limit=10&severity=SEV-1&status=INVESTIGATING" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Transition incident lifecycle status (INVESTIGATING -> MITIGATED -> RESOLVED)
curl -X PATCH http://localhost:5000/api/incidents/<INCIDENT_ID>/status \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"status":"MITIGATED","comment":"Temporary mitigation deployed."}'

# Inspect incident lifecycle history
curl http://localhost:5000/api/incidents/<INCIDENT_ID>/history \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Register a microservice (ADMIN token required)
curl -X POST http://localhost:5000/api/services \
  -H "Authorization: Bearer <ADMIN_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"api-gateway","description":"Public API edge gateway.","environment":"PRODUCTION","owner":"Platform Team"}'

# List services with impact metrics & query service incidents
curl "http://localhost:5000/api/services?environment=PRODUCTION&search=gateway" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
curl "http://localhost:5000/api/services/<SERVICE_ID>/incidents?page=1&limit=10&sortOrder=desc" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Query operational analytics & MTTR
curl http://localhost:5000/api/analytics/dashboard -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
curl "http://localhost:5000/api/analytics/mttr?startDate=2026-12-01&endDate=2026-12-12&severity=SEV-1" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
curl "http://localhost:5000/api/analytics/trends?startDate=2026-12-01&endDate=2026-12-12" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Create and inspect a post-mortem for a RESOLVED incident
curl -X POST http://localhost:5000/api/incidents/<RESOLVED_INCIDENT_ID>/postmortem \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"summary":"Connection pool exhaustion caused 503 responses.","rootCause":"Unbounded retries saturated database pool.","businessImpact":"14% request failures for 45 minutes.","resolutionSteps":"Applied pool cap and restarted pods.","lessonsLearned":"Need automated pool saturation alerts.","preventiveActions":"Enforce maxPoolSize and circuit breakers."}'
curl "http://localhost:5000/api/postmortems?page=1&limit=10" -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
curl http://localhost:5000/api/incidents/<RESOLVED_INCIDENT_ID>/postmortem -H "Authorization: Bearer <YOUR_JWT_TOKEN>"

# Import Postman Collection for Manual REST API Testing
# File: docs/postman_collection.json

# Run backend tests (pass TEST_MONGODB_URI pointing to an isolated test database)
npm run test:server

# Run frontend Vitest + React Testing Library UI tests
npm run test:client

# Build frontend production bundle (output in client/dist/)
npm run build:client

# Start backend in production mode
npm run start:server
```

### Actual Verification Results (Stage 10)
- **Backend Automated Suite (`node --test tests/*.test.js`)**: **52 passed, 0 failed, 0 skipped** across **8 suites** (`analytics`, `auth` unit + integration, `incident`, `incidentLifecycle`, `postMortem`, `securityAndIntegrity`, `service`) executed against an ephemeral MongoDB instance via `MongoMemoryServer`.
- **Frontend UI Suite (`npm run test:client` / Vitest + React Testing Library + jsdom)**: **8 passed, 0 failed** across `client/src/test/AppWorkflows.test.jsx` covering login/error alerts, registration password/role rules, Axios JWT interceptor, Dashboard KPIs/charts/loading/empty/error states, `ENGINEER` vs `ADMIN` RBAC guards, incident filtering/creation/lifecycle timeline, and `RESOLVED`-only post-mortem ownership workflows.
- **Production Build (`npm run build:client`)**: **753 modules transformed** cleanly with split route chunks (`index` entry `20.13 kB` / `6.73 kB` gzip, `vendor-react`, `vendor-http`, lazy `vendor-charts`), zero warnings.
- **Production Runtime Check**: Validated fail-fast startup rejection on weak `JWT_SECRET`/missing `CLIENT_ORIGIN`, live `NODE_ENV=production` Express (`:5000`) + Vite preview (`:5173`), hidden DB name on `/api/health`, strict multi-origin CORS allowlist/`403`, and live auth `429` rate limiting.

---

## 15. Deployment Preparation & Live Demo Status

### Live Demo Link

*Not yet deployed to a public cloud URL.* Deployment configurations ([`render.yaml`](./render.yaml) and [`client/vercel.json`](./client/vercel.json)) are prepared in the repository; the live deployment URL will be added here after deploying to Render + Vercel.

Deployment configuration files are prepared in the repository (`render.yaml` and `client/vercel.json`). Public cloud deployment has **not** been executed from this local workspace (no cloud CLI credentials/accounts provisioned here), so live deployment URLs are intentionally omitted.

### A. Backend on Render ([`render.yaml`](./render.yaml))
1. Connect your GitHub repository in **Render -> New -> Blueprint** (or create a Web Service with **Root Directory**: `server`).
2. Render automatically reads:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure secrets in the Render Environment tab (`sync: false` placeholders in `render.yaml`):
   - `NODE_ENV=production`
   - `TRUST_PROXY=true`
   - `MONGODB_URI=<your-mongodb-atlas-srv-uri>`
   - `JWT_SECRET=<random-32+-char-secret>`
   - `JWT_EXPIRES_IN=1d`
   - `CLIENT_ORIGIN=https://<your-vercel-domain>.vercel.app`
4. Run initial admin bootstrap once using Render Shell (or locally against Atlas with `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` set): `npm run seed:admin`.

### B. Frontend on Vercel ([`client/vercel.json`](./client/vercel.json))
1. Import the repository in **Vercel** and set **Root Directory** to `client` (Framework Preset: **Vite**).
2. Configure environment variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
3. Deploy; `client/vercel.json` rewrites `/(.*)` -> `/index.html` so direct refreshes on `/dashboard`, `/incidents/:id`, `/services`, `/postmortems`, and `/users` resolve cleanly through React Router.
4. Update `CLIENT_ORIGIN` on Render with your final Vercel production domain.

---

## 16. Screenshot Checklist & Demo Walkthrough

Automated browser screenshot capture (`webview_browser`) was attempted in this environment and returned `no active webview browser windows connected to Language Server`, so no screenshot image files were fabricated. See [docs/SCREENSHOT_AND_DEMO_GUIDE.md](./docs/SCREENSHOT_AND_DEMO_GUIDE.md) for the complete 7-screen capture checklist and step-by-step live internship demo script. Capture screenshots manually from a desktop browser running `npm run dev:server` + `npm run dev:client` into `docs/screenshots/`:

- [ ] **01 Login & Registration** (`/login`, `/register`): Verify public signup exposes `ENGINEER` workflow without role selector.
- [ ] **02 Main Dashboard & Analytics** (`/dashboard`): Capture live KPI cards, UTC date filter, Status Donut, Severity Stacked Bar, Daily Trends Line Chart, Service Impact table, and Recent Incidents.
- [ ] **03 Incident Listing** (`/incidents`): Capture search bar, Severity/Status/Microservice filters, and `+ New Incident` modal.
- [ ] **04 Incident Detail & Lifecycle Timeline** (`/incidents/:id`): Capture server UTC timestamps, transition bar (`MITIGATED` -> `RESOLVED`), comments, and visual timeline.
- [ ] **05 Microservice Management** (`/services`, `/services/:id`): Capture impact metrics and `ADMIN`-only register/edit/delete controls.
- [ ] **06 Post-Mortem Archive & Report** (`/postmortems`, `/postmortems/:id`): Capture 6-section analysis and `RESOLVED`-only guard.
- [ ] **07 User Administration** (`/users`): Capture `ADMIN`-only user table and role switch confirmation dialog (`Switch to ADMIN`/`ENGINEER`).

---

## 17. Code0 Development Activity Report

The complete post-implementation VS Code Code0 review report supplied for this assessment is documented in [CODE0_ACTIVITY_REPORT.md](./CODE0_ACTIVITY_REPORT.md). Code0 was installed and run **after** completing Stages 1–10 as a read-only full-stack review tool covering:

1. **Activity 1 — Full-Stack Architecture Review**: Assessed layered backend boundaries (`routes` -> `controllers` -> `services` -> `models` / `validators` / `middleware`) and modular React SPA organization.
2. **Activity 2 — Backend Security Review**: Verified JWT verification rules, backend RBAC, Zod `strictObject` validation, sanitization, and rate limiting; flagged credentials previously present in `server/.env.example`, which were remediated back to placeholders prior to Git commit/push.
3. **Activity 3 — Frontend Review**: Reviewed centralized Axios interceptors, `AuthContext` `/auth/me` verification, `ProtectedRoute` guards, parallel dashboard fetching, and noted the 100-item `PostMortemFormModal` resolved-incident picker pagination limit.
4. **Activity 4 — Performance Review**: Reviewed bounded pagination, Mongoose indexes, aggregation-based service impact stats, and scaling notes for `serviceAnalytics` materialization and in-memory rate limiting.
5. **Activity 5 — Independent Verification**: Explicitly separated Code0 static review findings from executed tests; local `node --test` (`52/52` backend), Vitest (`8/8` frontend), and `vite build` runs were then independently executed and verified against isolated test databases.

---

## 18. Known Limitations

- **Single-Instance In-Memory Rate Limiter**: `rateLimitMiddleware.js` stores counters per Node process; horizontal multi-instance scaling on Render beyond 1 instance would benefit from an external Redis store.
- **JWT Storage Trade-off**: Client stores JWTs in `localStorage` (`cit_auth_token`) for SPA persistence against Bearer auth headers; migrating to `HttpOnly; Secure; SameSite` cookies is recommended if stricter XSS isolation is needed.
- **No Graphical Browser Screenshots Captured Here**: Headless HTTP/Vitest/production preview verification succeeded, but no desktop GUI browser window was connected in the sandboxed environment to save visual `.png` screenshots.
- **Git History Initialization**: Repository workspace is not yet committed to a remote GitHub repo; commit and push from local Git before connecting Render/Vercel.
- **Initial Post-Mortem Picker Cap**: `PostMortemFormModal` loads up to the newest `100` resolved incidents when opened from `/postmortems` (users can also create directly from any `/incidents/:id` page).

---

## 19. Incremental Roadmap

All Stages 1–10 are completed. See [ROADMAP.md](./ROADMAP.md) for the full stage-by-stage engineering record.
