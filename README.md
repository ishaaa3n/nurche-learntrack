# Nurche Teacher Training

Nurche helps administrators prepare teachers for live classes by creating structured training, assigning it with due dates, and tracking completion and reflection notes.

## Features

- **Administrator:** create and edit training modules with lessons, video/PDF/presentation materials, optional quizzes, classroom practice, and reflection prompts; create teacher accounts; assign modules; and filter progress and completion notes.
- **Teacher:** view assigned training, open lesson materials, complete lessons and any required knowledge check, and submit practice/reflection notes.
- **Persistence and access control:** PostgreSQL stores users, modules, assignments, lesson progress, quiz attempts, and completion records. The API enforces admin and teacher roles and scopes teacher data to the signed-in user.

## Screenshots

The screenshots below show the administrator and teacher workflows. The full screenshot set is in [`screenshots/`](screenshots/).

### Landing page and administration

| Nurche landing page | Administrator overview |
| --- | --- |
| ![Nurche landing page](screenshots/Screenshot%202026-12-13%20040450.png) | ![Administrator overview with training completion summary](screenshots/Screenshot%202026-12-13%20223227.png) |

| Teacher accounts | Training module library |
| --- | --- |
| ![Administrator teacher accounts screen](screenshots/Screenshot%202026-12-13%20223314.png) | ![Training module library](screenshots/Screenshot%202026-12-13%20203345.png) |

| Create a training module | Administrator progress review |
| --- | --- |
| ![Create training module form](screenshots/Screenshot%202026-12-13%20225143.png) | ![Administrator training progress table](screenshots/Screenshot%202026-12-13%20225255.png) |

### Teacher learning experience

| Assigned training | Lesson with video material |
| --- | --- |
| ![Teacher's assigned training modules](screenshots/Screenshot%202026-12-13%20223926.png) | ![Teacher lesson with video learning material](screenshots/Screenshot%202026-12-13%20224023.png) |

| Knowledge check | Completion reflection |
| --- | --- |
| ![Teacher knowledge check](screenshots/Screenshot%202026-12-13%20224954.png) | ![Teacher completion reflection form](screenshots/Screenshot%202026-12-13%20225011.png) |

## Run locally with Docker

### Requirements

- Docker Desktop (or Docker Engine) with Docker Compose
- Git

### Start the application

From the repository root, copy the example environment file and start the services:

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

The API container applies Alembic migrations at startup. The first frontend build may take a few minutes.

Open:

- Frontend: <http://localhost:5173>
- API health: <http://localhost:8000/api/v1/health>
- Interactive API documentation: <http://localhost:8000/docs>

### Create the first administrator

Set the name, email, and password to values you choose. The password must satisfy the application's password validation rules.

```powershell
docker compose exec api python -m scripts.seed_admin --name "Nurche Admin" --email "admin@example.com" --password "Choose-A-Local-Password-123!"
```

Sign in at <http://localhost:5173/login> with the email and password you supplied. There are no hard-coded demo accounts. Create teacher accounts from **Teachers** in the administrator workspace.

### Stop and restart

```powershell
docker compose down
docker compose up -d
```

PostgreSQL data and uploaded files are stored in Docker named volumes and survive container restarts. To intentionally delete the local database and uploaded files, run `docker compose down -v`.

## Demonstration walkthrough

1. Sign in as the administrator.
2. Create a module with at least one lesson, a practice prompt, and a reflection prompt. Add a knowledge check if you want to demonstrate the quiz step.
3. Open **Teachers** and create a teacher account with a temporary password.
4. Open **Assignments**, select the teacher and module, set a future due date, and assign the training.
5. Sign out and sign in as the teacher. Open **My training**, start the assignment, complete each lesson, pass the knowledge check when present, and submit reflection notes.
6. Sign back in as the administrator and open **Progress**. Filter for the teacher or module and review the assignment status and submitted notes.
7. Restart the services with `docker compose restart` and confirm that the records are still present.

For a short narration of how AI tools were used to build and validate the project, see [docs/AI_DEVELOPMENT_DEMO.md](docs/AI_DEVELOPMENT_DEMO.md).

## Development checks

Frontend checks:

```powershell
cd frontend
npm ci
npm test
npx tsc --noEmit
npm run build
```

Backend workflow tests use an isolated in-memory SQLite database:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m pytest
```

## Project structure

```text
backend/     FastAPI API, SQLAlchemy models/services, Alembic migrations, seed command, tests
frontend/    React and TypeScript application, UI workflows, frontend tests
images/      Brand assets and sample lesson resources
compose.yaml Local PostgreSQL, API, and frontend services
```

## Environment configuration

`.env.example` contains local Docker Compose defaults. Change database and JWT secrets before using a shared environment; do not commit a real `.env` file or production credentials. The frontend's standalone Vite configuration is documented in [frontend/.env.example](frontend/.env.example).

