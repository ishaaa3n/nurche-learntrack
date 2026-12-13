# AI-assisted development demonstration

## Short presentation script (about 60–90 seconds)

> I used AI coding tools throughout development as an implementation and review aid. I began with the business requirements and architecture, then worked through the application in small backend and frontend slices so each part could be inspected and validated.
>
> AI assistance helped draft API and database code, connect the administrator and teacher workflows, refine the interface using Nurche references, and troubleshoot issues found while running the app. I also used it to build focused workflow tests for sign-in, module authoring, assignment, completion notes, and progress review.
>
> I reviewed the generated changes against the requirements, made the product and design decisions, and checked the workflows with automated tests, TypeScript, production builds, and Docker. The AI supported the work; it did not replace reviewing or validating the application.

## What to show during the walkthrough

1. Show `Assignment` and `ARCHITECTURE.md` as the source requirements and design plan.
2. Show the backend service/API structure and the React administrator and teacher screens.
3. Run `npm test` in `frontend` and `python -m pytest` in `backend` to show workflow checks.
4. Open the app using the Docker steps in the root README and demonstrate creating a module, assigning it, completing it as a teacher, and reviewing progress as an admin.

Only describe AI use that reflects the actual development process. This script is a concise summary and can be adjusted to name the specific tools used during the presentation.

