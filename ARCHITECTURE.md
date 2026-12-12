# Nurche Teacher Training Management System

## Phase 1: Requirements and Architecture

### Scope and success criteria

Build a local, working training management system for administrators and teachers. Business records must persist in PostgreSQL. The completed system must support authentication, role-based access, module creation and assignment, teacher completion with notes, and administrator progress reporting using database records.

The primary end-to-end success path is: an administrator creates modules and teacher accounts, assigns modules with deadlines, a teacher completes an assigned module with notes, and an administrator can see the persisted completion and notes. A teacher must not be able to view another teacher's records.

### Assumptions and decisions

- Use the requested React, TypeScript, Vite, Tailwind CSS, FastAPI, SQLAlchemy 2, Alembic, and PostgreSQL stack.
- Keep the application a modular monolith. The frontend calls a versioned REST API; the backend owns authorization and business rules.
- A teacher account is a `User` with a `TeacherProfile`. Admins create teacher accounts; public registration is not part of the required workflows.
- Store learning objectives as JSON text/JSON data and training content as text. This keeps the initial module editor simple while preserving structured objectives.
- Keep modules and users referenced by historical assignments. Deletion should be restricted where it would erase training history; use inactive accounts and safeguards rather than cascading away business records.
- An assignment represents one teacher-module assignment. A PostgreSQL partial unique index prevents duplicate active assignments while permitting a later reassignment after an assignment is cancelled or otherwise made inactive. The initial MVP can use assignment status plus an explicit reassignment action to enforce that rule.
- Completion records are append-only and related one-to-many to an assignment so submitted notes are preserved. Completing an already completed assignment is rejected; a new completion record is created only through an explicit future resubmission policy.
- JWT access tokens are short-lived. Logout clears the client token; token revocation/refresh-token infrastructure is outside the MVP unless implementation needs demonstrate otherwise.
- Docker Compose will run PostgreSQL and the application services for local development. Secrets and connection details come from environment configuration; `.env.example` contains placeholders only.

### Architecture

```mermaid
flowchart LR
  Browser[React + TypeScript UI] -->|REST /api/v1| API[FastAPI routes]
  API --> DEP[Auth and role dependencies]
  DEP --> SVC[Domain services]
  SVC --> REPO[Repositories]
  REPO --> DB[(PostgreSQL)]
  MIG[Alembic migrations] --> DB
  SEED[Development seed command] --> SVC
```

Routes validate transport inputs and shape responses. Dependencies establish the authenticated user and role. Services enforce workflows and transaction boundaries. Repositories encapsulate SQLAlchemy operations. Models and schemas remain separate. The teacher completion service inserts the completion record and updates assignment status in one database transaction.

### Data model

```mermaid
erDiagram
  USERS ||--o| TEACHER_PROFILES : has
  USERS ||--o{ TRAINING_MODULES : creates
  USERS ||--o{ MODULE_ASSIGNMENTS : assigns
  USERS ||--o{ MODULE_ASSIGNMENTS : receives
  TRAINING_MODULES ||--o{ MODULE_ASSIGNMENTS : assigned_as
  MODULE_ASSIGNMENTS ||--o{ COMPLETION_RECORDS : records
  USERS {
    uuid id PK
    string full_name
    string email UK
    string hashed_password
    enum role
    boolean is_active
    datetime created_at
    datetime updated_at
  }
  TEACHER_PROFILES {
    uuid id PK
    uuid user_id FK,UK
    string phone_number
    string department
    date joining_date
  }
  TRAINING_MODULES {
    uuid id PK
    string title
    text description
    json learning_objectives
    text content
    string category
    enum difficulty_level
    integer estimated_duration
    uuid created_by FK
    datetime created_at
    datetime updated_at
    datetime archived_at
  }
  MODULE_ASSIGNMENTS {
    uuid id PK
    uuid teacher_id FK
    uuid module_id FK
    uuid assigned_by FK
    datetime assigned_at
    datetime due_date
    enum status
    datetime started_at
    datetime completed_at
    datetime cancelled_at
  }
  COMPLETION_RECORDS {
    uuid id PK
    uuid assignment_id FK
    uuid teacher_id FK
    text completion_notes
    datetime submitted_at
  }
```

Use indexes for user email, assignment teacher/module/status/due date, and completion assignment/teacher. Foreign keys preserve referential integrity. Teacher profile is one-to-one with its user. Completion records reference both assignment and teacher; the service verifies they match. Do not cascade deletion through assignments or completion history. Module removal uses archival when history exists.

### Authorization rules

- Only an active admin can manage users, modules, assignments, and global analytics.
- Teachers can read and update their own profile fields allowed by the API, and can read only their own assignments, modules attached to those assignments, and completion history.
- A teacher can start or complete an assignment only when the assignment belongs to the authenticated teacher and has an allowed status.
- The API derives teacher identity from the JWT principal; it never accepts a client-supplied teacher ID as proof of access.
- Completion requires non-empty notes and atomically stores notes and status. Duplicate active assignment and invalid/past deadlines are rejected with consistent API errors.

### Initial API contract

All routes are under `/api/v1` and return validated schemas with consistent error bodies.

| Area | Initial endpoints |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Admin users/teachers | `GET /teachers`, `POST /teachers`, `GET /teachers/{id}`, `PATCH /teachers/{id}` |
| Modules | `GET /modules`, `POST /modules`, `GET /modules/{id}`, `PATCH /modules/{id}`, `DELETE /modules/{id}` (archive when referenced) |
| Assignments | `GET /assignments`, `POST /assignments`, `GET /assignments/{id}`, `PATCH /assignments/{id}` |
| Teacher workflow | `GET /teacher/my-assignments`, `GET /teacher/my-progress`, `POST /assignments/{id}/start`, `POST /assignments/{id}/complete` |
| Analytics | `GET /admin/dashboard`, `GET /admin/progress`, `GET /admin/teachers/{id}/progress` |

List APIs will support pagination and relevant filters. Admin progress filters include teacher, module, and status. Overdue is derived from an incomplete assignment whose due date has passed, rather than stored as an independent status.

### Proposed project structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/v1/
│   │   ├── core/              # settings, security, errors
│   │   ├── db/                # session and base metadata
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── repositories/
│   │   ├── services/
│   │   └── main.py
│   ├── alembic/
│   ├── scripts/               # development seed
│   └── tests/
├── frontend/
│   └── src/
│       ├── api/
│       ├── app/                # router and providers
│       ├── components/
│       ├── features/           # auth, admin, teachers, modules, progress
│       ├── layouts/
│       └── pages/
├── docs/
├── docker-compose.yml
├── .env.example
└── README.md
```

### Phased implementation and review gates

Each phase is a separate reviewable unit. Stop after each phase for the user's commit before beginning the next.

1. **Requirements and architecture** — this document, ER diagram, authorization outline, API outline, and project structure. Verify scope and design consistency.
2. **Backend foundation and persistence** — configuration, PostgreSQL/SQLAlchemy, models, initial Alembic migration, health endpoint, and seed setup. Verify migration and database startup.
3. **Authentication and teacher management** — password hashing, JWT login/current-user/logout, role dependencies, teacher CRUD, and authorization checks.
4. **Training modules and assignment workflows** — module CRUD/archive, multi-teacher/module assignment, deadlines, duplicate prevention, and assignment reads/updates.
5. **Completion and analytics** — transactional completion notes, teacher-scoped progress, admin dashboard/progress, filtering, and overdue calculations.
6. **Frontend foundation and authentication** — Vite/React/TypeScript, styling and routing, API client, login, protected layouts, and role-aware navigation.
7. **Admin and teacher workflows** — dashboards, module management, assignment UI, teacher profile/progress, training content, and completion notes.
8. **Integration, tests, and delivery** — critical workflow tests, responsive/error/empty states, Docker Compose, realistic seed data, `.env.example`, README, and demo steps/AI usage note. Verify the definition-of-done walkthrough and persistence after restart.

### Success checks

- An admin can sign in and create modules, teacher accounts, and deadline-based assignments.
- A teacher sees only their own assignments, can read the assigned content, and completes with required notes.
- The completion and notes persist across application restarts and appear in admin progress views.
- Unauthorized access, duplicate active assignments, invalid deadlines, empty notes, and duplicate completion attempts return meaningful errors.
- Dashboard totals are calculated from PostgreSQL records and teacher data isolation is enforced by backend queries and authorization.
