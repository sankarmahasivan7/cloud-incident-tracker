# Code0 AI-Assisted Development Report – Cloud Incident & Post-Mortem Tracker

## Student Project Overview

**Project:** Cloud Incident & Post-Mortem Tracker  
**Repository:** https://github.com/sankarmahasivan7/cloud-incident-tracker  
**Technology stack:** React.js, Vite, Node.js, Express.js, MongoDB Atlas, Mongoose, and JWT authentication.

This report documents the use of the Code0 VS Code extension after the application had already been developed. Code0 was used for a structured review of the completed project; it was not used to implement the original application features.

## Code0 Usage Summary

I asked Code0 to perform a read-only professional full-stack review covering architecture, backend functionality, frontend integration, security, and performance. The review inspected the project currently available at the time of review, including its client and server folders, routes, middleware, service layers, models, validators, React pages, shared components, and test files.

No application source code was changed as part of this review. Code0 identified review findings and suggested minimal practical improvements. Findings identified by Code0 are recommendations until independently verified by me.

## Development Activity 1: Full-Stack Architecture Review

### Objective

Assess the organisation, maintainability, and separation of concerns in the completed MERN application.

### What I asked Code0 to do

I asked Code0 to inspect the frontend and backend folder structures, evaluate separation of concerns, identify unnecessary complexity or duplicated logic, and review the organisation of controllers, routes, middleware, models, and services.

### Assistance provided by Code0

Code0 reviewed the project's layered backend structure:

- Route modules define endpoint access and role requirements.
- Controllers handle HTTP request and response formatting.
- Services contain business logic for authentication, incidents, lifecycle transitions, microservices, post-mortems, users, and analytics.
- Mongoose models define persistent data and indexes.
- Middleware centralises authentication, authorisation, validation, sanitisation, rate limiting, and error responses.
- Zod validators provide request validation before services are called.

Code0 assessed this as a generally sound separation of concerns. It also found that the React client separates API service functions, authentication context, protected routes, layouts, pages, common components, and domain-specific modal components. Reusable components such as tables, pagination, alerts, form inputs, status badges, and loading states improve maintainability.

### My independent verification

I need to inspect the folder structure and trace representative request flows myself, for example `routes/incidentRoutes.js` to `controllers/incidentController.js` to `services/incidentService.js`. I should also confirm that future changes continue to put business rules in services rather than duplicating them across controllers or pages.

### Outcome

The project uses a maintainable, layered structure appropriate for an internship-scale MERN application. No architectural rewrite was recommended.

## Development Activity 2: Backend Security Review

### Objective

Review authentication, role-based access control, request validation, environment configuration, and sensitive-data handling.

### What I asked Code0 to do

I asked Code0 to inspect JWT authentication, `ADMIN` and `ENGINEER` authorisation, input validation, CORS/API configuration, and possible credential exposure.

### Assistance provided by Code0

Code0 identified the following implemented security controls:

- JWT verification constrains the expected issuer and signing algorithm in `server/utils/jwt.js`.
- Authentication reloads the current user before applying authorisation in `server/middleware/authMiddleware.js`.
- Role checks are enforced on backend routes, including admin-only service management and user-role management.
- Public registration prevents clients from assigning themselves the `ADMIN` role.
- Zod schemas, strict request objects, sanitisation middleware, payload size limits, CORS allowlisting, Helmet, and centralised error handling are present.

Code0 also identified a critical configuration issue in the reviewed working tree: sensitive values were present in `server/.env` and duplicated in `server/.env.example`. The report intentionally does not reproduce any database connection strings, JWT secrets, or passwords.

The recommended minimal remediation is to rotate affected credentials, replace template values with obvious placeholders, ensure `.env` files are ignored by Git, and remove any accidentally committed secrets from repository history if applicable.

### My independent verification

I need to verify whether the sensitive files were ever committed or pushed by checking local Git history and the GitHub repository history. If they were exposed, I must rotate the MongoDB Atlas database user password, JWT secret, and bootstrap-admin credentials immediately before submission or deployment.

I should independently test that an `ENGINEER` receives a `403` response for admin-only API endpoints and that a registration request cannot create an administrator. I should perform this only against a safe local or dedicated test environment.

### Outcome

The application includes several useful backend security controls, but environment-secret handling requires immediate independent verification and remediation. The credential finding was identified from files present in the reviewed working tree; Code0 did not establish Git commit history.

## Development Activity 3: Frontend Review

### Objective

Review API integration, authentication state management, protected routes, role-based UI access, and visible application states.

### What I asked Code0 to do

I asked Code0 to inspect frontend API calls, authentication state, protected routing, role-based UI controls, unnecessary requests, loading/error/empty states, and component reusability.

### Assistance provided by Code0

Code0 found that the client uses a shared Axios client in `client/src/services/apiClient.js`, which attaches bearer tokens and clears authentication state after unauthorised responses. `AuthContext` restores the current user through `/auth/me`, while `ProtectedRoute` prevents unauthenticated access and restricts the user-management page to administrators.

The review also found reusable UI primitives and consistent loading, error, and empty-state handling across major pages. Dashboard analytics calls are made in parallel rather than sequentially.

One functional limitation was identified: `PostMortemFormModal` fetches only the first 100 resolved incidents when choosing an incident for a new post-mortem. Older eligible incidents may not be selectable after the application contains more than 100 resolved incidents.

The minimal improvement is to provide a searchable or paginated eligible-incident API/query instead of relying on a fixed first page.

### My independent verification

I need to test the application manually as both an `ENGINEER` and an `ADMIN`, checking redirects, protected-page access, hidden admin controls, and backend error messages. I should also seed or create more than 100 resolved incidents in a dedicated test database to confirm the post-mortem selection limitation before changing it.

### Outcome

The frontend has clear organisation and sensible shared UI patterns. The post-mortem picker limitation is a scalability improvement item, not evidence that ordinary low-volume usage is currently broken.

## Development Activity 4: Performance Review

### Objective

Review database-query efficiency, pagination, aggregation design, client API behaviour, and rate-limiting implementation.

### What I asked Code0 to do

I asked Code0 to identify inefficient database queries, pagination/filtering concerns, unnecessary React re-renders, and potential performance bottlenecks.

### Assistance provided by Code0

Code0 noted several positive design choices:

- Incident, service, and post-mortem listing endpoints use bounded pagination.
- Relevant Mongoose indexes are defined for common incident filters.
- Service-list impact information is calculated with an aggregation instead of an N+1 request pattern.
- Dashboard requests use `Promise.all` for concurrent loading.

Code0 identified two future scaling concerns:

1. The service analytics aggregation builds a `matchedIncidents` array for each service. With large incident histories, this can increase MongoDB memory and processing use. The suggested improvement is to aggregate counts and durations inside the lookup pipeline rather than materialising all incidents.
2. The rate limiter stores counters in the Node.js process memory. It is adequate for a single instance but does not share limits across multiple backend instances and resets on restart. A shared store such as Redis would be appropriate if the application is horizontally scaled.

### My independent verification

I need to collect MongoDB query plans and realistic-volume performance measurements before treating either item as a production bottleneck. I should use `explain()` on frequent analytics/list queries and load test the API in a non-production environment. I also need to confirm the expected deployment model before deciding whether a distributed rate-limit store is necessary.

### Outcome

The current implementation is suitable for the assessment scale. The identified changes are targeted scalability improvements rather than a reason to rewrite the application.

## Development Activity 5: Independent Verification

### Objective

Distinguish Code0-generated review observations from results independently confirmed through testing or repository inspection.

### What I asked Code0 to do

I asked Code0 to provide evidence-based findings and to avoid claiming successful tests that were not executed.

### Assistance provided by Code0

Code0 inspected source files and test definitions. It attempted to run the frontend test suite using `npm test` in the client folder. The run did not start successfully because the review environment prevented Vite/esbuild from reading required project directories. A subsequent elevated execution attempt could not be started by the environment.

Server integration tests were not run because their test setup connects to MongoDB and performs destructive cleanup/drop operations on test databases. No claim is made that either frontend or backend test suite passed during this review.

### My independent verification

Before submission, I should:

1. Run `npm test` from `client` on my local machine and record the result.
2. Configure an isolated `TEST_MONGODB_URI`, never a production database, then run `npm test` from `server`.
3. Confirm Git ignore rules and inspect GitHub history for secrets.
4. Verify role-based endpoints manually or with Postman using both account roles.
5. Re-check the post-mortem picker with data beyond one page.
6. Record screenshots or terminal output from my own successful verification for the assessment evidence.

### Outcome

This activity report separates source-code review from executed verification. The source review occurred; successful automated test execution was not established in this Code0 session.

## AI Contribution

Code0 contributed a structured, read-only review of the completed application. Its contribution was limited to analysing existing implementation details, highlighting maintainability/security/performance risks, and proposing minimal remediation steps. Code0 did not create the original application architecture or features described in this report.

## Learning Outcomes

This review reinforced the following engineering practices:

- Maintain clear boundaries between routes, controllers, services, models, middleware, and client UI layers.
- Enforce role-based access on the backend even when the frontend hides restricted controls.
- Validate and sanitise requests at application boundaries.
- Treat credentials in configuration files and templates as security-sensitive.
- Design analytics pipelines and rate limiting with future scale in mind.
- Separate AI-assisted review observations from independently verified test evidence.

## Conclusion

Code0 was used after development as an AI-assisted code-review tool for the Cloud Incident & Post-Mortem Tracker. The review found a generally well-organised full-stack application with meaningful security and maintainability controls. The most urgent follow-up is independently verifying and remediating secret exposure. Other findings are practical scalability and usability improvements that can be prioritised after security remediation and local test verification.
