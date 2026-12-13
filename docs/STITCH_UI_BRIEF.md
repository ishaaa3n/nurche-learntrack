# Nurche UI brief for Stitch

Copy the **shared product prompt** into Stitch first. Then paste one screen prompt at a time so Stitch can keep the same design language across the product. Generate desktop and mobile layouts for each screen.

## Shared product prompt

```text
Design a polished, responsive SaaS web app called Nurche for managing teacher training before teachers begin live classes. The two user roles are Admin and Teacher. Admins create teacher accounts, write training modules, assign modules with deadlines, and monitor progress. Teachers view only their own assigned training, read module content, submit completion notes, and track their progress.

Visual direction: calm, supportive, credible, and education-focused. Avoid a generic corporate template, childish classroom clipart, school chalkboard clichés, and overly saturated colors. Use warm ivory (#F7F8F4) page backgrounds, white cards, deep ink/navy (#19324D) for primary text, teal/forest green (#347463) for primary actions and completed states, soft sage (#E7F0EB) for subtle surfaces, and warm amber (#E7A34B) for deadlines and attention. Use red only for overdue/error states. Keep contrast accessible.

Typography: use Manrope for headings and DM Sans for body text and controls. Use clear type hierarchy, concise labels, generous spacing, 12–16px card radii, thin neutral borders, and restrained shadows. Use Lucide-style line icons. Use a simple Nurche wordmark with a small open-book/leaf symbol; keep the mark consistent on every screen.

Authenticated desktop layout: fixed left sidebar about 248px wide, a slim top bar, and a spacious content canvas. Admin sidebar: Overview, Teachers, Training Modules, Assignments, Progress. Teacher sidebar: Overview, My Training, My Profile. Highlight the current item with a pale sage background and green icon. The top bar has a page title or breadcrumb, a search affordance only where useful, a notification bell, and the signed-in user's avatar/name. Use the same shell and spacing across authenticated screens.

Responsive behavior: on tablet collapse the sidebar to icons; on mobile use a compact top bar and a bottom navigation or slide-out menu. Tables become stacked teacher/assignment cards on small screens. Forms become one column. Keep primary actions visible and controls comfortably tappable.

Use realistic training-product content, dates, teacher names, module names, statuses, and completion percentages. Include useful empty, loading, validation, and success states when relevant. Every visible control must have a clear purpose and action. Do not invent public teacher self-registration: admins create teacher accounts. Do not invent features or navigation outside the described screen.
```

## Screen 1: Login with teacher-training motion

```text
Create the Nurche sign-in screen using the shared product visual direction. This is the public entry point before authentication, so do not show the authenticated sidebar.

Layout: full-height split screen. Left 43% is a deep navy-to-forest gradient brand panel with the Nurche mark at top, a large warm headline “Prepare with confidence. Teach with impact.”, one short line explaining that Nurche guides teachers through the training they need before live classes, and a small “A clear path from learning to leading a class” caption near the bottom. Right 57% is a warm ivory surface with a centered sign-in card, max width about 440px.

Sign-in card components in order: “Welcome back” heading, short helper text, labeled email field, labeled password field with show/hide control, “Remember me” checkbox, “Forgot password?” text link, full-width green “Sign in” button, divider, and a quiet help line “Need an account? Ask your Nurche administrator.” Do not include a self-sign-up link or social login buttons. Include inline invalid-credentials and required-field states.

Training illustration and animation on the left: create a tasteful flat editorial illustration, not a photo. Show a teacher preparing a lesson beside an open book and a small group of learners, with three floating training artifacts: a lesson-plan card, a checklist with one item ticking complete, and a circular progress indicator moving from 68% to 69%. Add a dotted route connecting “Learn”, “Practice”, and “Ready to teach”. Animate only these details: slow 6–8 second book/page float, gentle 10–12 second progress-ring fill, one checkmark draw-on every few seconds, and tiny drifting dots. Motion should feel calm and encouraging, loop smoothly, and never compete with the sign-in form. Respect reduced-motion settings by showing a still illustration. No flashing, bouncing buttons, or rapid movement.

On mobile, stack the brand illustration above the sign-in form as a short 180px hero; preserve the form's full width and keep the motion subtle. Return a polished desktop and mobile design.
```

## Screen 2: Admin dashboard

```text
Create the authenticated Nurche Admin Overview dashboard in the shared app shell. Use the Admin sidebar with Overview active.

Main content: greeting “Good morning, Maya” and subtitle “Here’s how teacher training is progressing.” Put a compact date range selector at upper right. First row contains four KPI cards: Registered teachers, Training modules, Active assignments, Overall completion. Each card has one large value, a small descriptive label, a restrained icon, and a simple comparison/context line. Show a 72% overall completion ring in the fourth card.

Second row: a wide “Training completion” card with a clean horizontal stacked bar showing completed, in progress, and assigned counts; beside it a “Needs attention” card with overdue teacher count and a button “Review overdue”. Third row: “Recent teacher activity” list with teacher avatar, name, module, action (“started training” or “completed training”), and relative time. Beside or below it show “Upcoming deadlines” with due date, teacher, module, and a small amber urgency label.

Provide working-looking links/buttons for View teachers, Manage modules, Assign training, and View progress, each pointing to the relevant product area. Keep charts simple and based on actual counts. Include empty-state copy for a new organization with no assignments. Mobile stacks KPI cards and activity lists; no tiny chart labels.
```

## Screen 3: Teacher directory

```text
Create the Nurche Admin Teachers page using the shared app shell with Teachers active.

Header: breadcrumb “Admin / Teachers”, title “Teachers”, helper line “Manage teacher accounts and follow their training.” Right-aligned primary green “Add teacher” button.

Summary strip: total teachers, active teachers, teachers with overdue training. Below it place a search field (“Search by name or email”), department filter, account status filter, and training status filter. Main content is an accessible table with columns Teacher, Department, Assigned, Completed, Progress, Status, and row action. Teacher cell has initials avatar, full name, and email. Progress uses a slim green bar and percent. Status pills use green Active, neutral Inactive, amber Overdue. Each row has “View profile” action and an overflow menu for edit/deactivate. Add pagination and total results.

The Add teacher action opens a right-side drawer with full name, email, temporary password, phone, department, and joining date fields; show required markers, password visibility, validation messages, Cancel, and Create teacher actions. Do not show public signup language. Mobile renders each teacher as a card with progress and a clear View profile action.
```

## Screen 4: Teacher profile and progress

```text
Create the Nurche Admin teacher detail page using the shared app shell with Teachers active.

Top section: breadcrumb “Teachers / Aisha Patel”, back link, avatar, teacher name, email, department, active badge, joining date, and “Edit teacher” action. Under it show a wide progress summary: completion ring and percent, completed count, pending count, overdue count, and next deadline.

Below use tabs: Training assignments (active), Completion notes, Profile details. The assignments tab has a table/list with module title and category, assigned date, due date, status, completion date, and action to open details. Overdue rows receive a subtle amber background and overdue chip. Completed rows show a green check and “Completed”. Clicking a completed row or notes tab exposes the teacher's submitted completion notes with submission timestamps. Profile details shows phone, department, joining date, and account status in a clean definition list.

Include a small “Assign training” action for this teacher. Keep personal identifiers readable but visually secondary to progress. On mobile stack the summary metrics and use assignment cards.
```

## Screen 5: Training modules library (admin)

```text
Create the Nurche Admin Training Modules page in the shared app shell with Training Modules active.

Header: title “Training modules”, helper “Build the learning path teachers follow before live classes.” Primary “Create module” button. Show compact totals for available modules and categories.

Add search by title, category filter, difficulty filter, and an “Archived” toggle. Display modules as a responsive card grid. Each card includes category icon, category label, module title, 1–2 line description, difficulty chip, estimated duration, objective count, assigned-teacher count, and a kebab menu for Edit, Archive, Delete when safe. Card click opens the module detail/preview. Use varied but consistent simple line illustrations/icons tied to training topics such as lesson planning, classroom management, communication, and safeguarding; do not use random stock photography.

Include helpful empty state with “Create your first training module”. Archive/delete actions open a confirmation dialog that explains existing assignment history will be preserved. Mobile uses one card per row.
```

## Screen 6: Create or edit training module

```text
Create the Nurche Admin Create Training Module page in the shared shell with Training Modules active. This is a focused authoring form, not a marketing page.

Header with back link “Training Modules”, title “Create training module”, helper text “Give teachers clear guidance and a practical learning goal.” Main form uses a two-column desktop layout: wide content column and a narrow settings column.

Content column sections: Basics with title and category fields; Description with a short textarea and character guidance; Learning objectives with repeatable objective rows, drag handle, remove icon, and “Add objective”; Training content with a large readable rich-text-like editor area supporting headings, paragraphs, and lists (show an example hint, not a nonfunctional toolbar full of controls). Settings column: difficulty select (Beginner, Intermediate, Advanced), estimated duration in minutes, and a live preview card summarizing title/category/difficulty/time.

Sticky bottom action bar: Cancel, Save draft only if drafts exist in the product (otherwise omit it), and primary “Save module”. Show field errors inline and a success toast after saving. For edit mode change title/action to “Edit training module” and “Save changes”. Mobile collapses into one column and keeps Save visible at the bottom.
```

## Screen 7: Assign training flow

```text
Create the Nurche Admin Assign Training screen in the shared shell with Assignments active. Use a clear three-step wizard with progress labels: 1 Choose teachers, 2 Choose modules, 3 Set deadline.

Step 1: searchable, filterable teacher list with checkboxes, avatar, name, department, and a selection count. Include “Select all on this page” and selected-teacher chips. Step 2: searchable module cards/rows with checkboxes, category, difficulty, and duration; show selected module count. Step 3: show a required date-and-time deadline field and a review summary with a teacher-by-module assignment matrix/count, e.g. “3 teachers × 2 modules = 6 assignments”. Clearly flag any teacher/module combination already actively assigned and let the admin resolve duplicates before submission.

Footer actions: Back, Continue, Cancel, and final green “Assign training”. On submit show a confirmation dialog summarizing assignment count and deadline, then a success state with link “View assignments”. Preserve selections when moving between steps. Mobile converts the wizard into a vertical stepper.
```

## Screen 8: Assignments list

```text
Create the Nurche Admin Assignments page in the shared app shell with Assignments active.

Header: title “Assignments”, subtitle “See who is working on which training and when it is due.” Primary “Assign training” button. Add summary cards for Active, In progress, Completed, and Overdue. Filters: teacher search/select, module select, status select, overdue toggle, and date range. Add a clear-filter action.

Table columns: Teacher, Module, Assigned, Due date, Status, Completion, and row actions. Status pills: Assigned (neutral blue), In progress (teal), Completed (green), Overdue (amber indicator in addition to underlying status). Show completion date when completed. Row action opens detail; admin can edit deadline or cancel an active assignment from an overflow menu with a confirmation dialog. Add pagination and result count. Mobile uses compact cards with teacher/module names and due/status as the strongest information.
```

## Screen 9: Admin progress dashboard

```text
Create the Nurche Admin Progress page in the shared shell with Progress active.

Header: title “Training progress”, subtitle “Monitor completion across teachers and modules.” Add filters for teacher, module, status, and overdue only; include date range only if useful. Summary row shows assigned, completed, pending, overdue, and overall completion percent.

Main section has two tabs: By teacher and By module. By teacher is a sortable table with teacher/avatar, assigned count, completed count, pending count, overdue count, progress bar, and View profile action. By module is a compact table with module/category, assigned count, completed count, pending count, and completion percent. Below include assignment details table with teacher, module, deadline, status, completion date, and a “View notes” action when notes exist. Empty filters show a no-results state with Reset filters.

Use charting only for a compact completion distribution if it improves clarity; prioritize readable tables and operational actions. Mobile stacks teacher/module rows as cards.
```

## Screen 10: Teacher dashboard

```text
Create the Nurche Teacher Overview dashboard in the shared app shell with Overview active and teacher-specific navigation.

Greeting: “Welcome back, Aisha” and supportive subtitle “Your next step toward the classroom is ready.” First row contains four compact KPI cards: Assigned modules, Completed, Pending, Overdue. Add a prominent circular completion indicator with percentage and text such as “4 of 7 modules complete”.

Main area: “Continue learning” card for the most urgent in-progress module with category, duration, due date, progress state, and primary “Continue module” action. “Upcoming deadlines” list sorted soonest first with module, due date, and amber urgency for near deadlines. “My training path” uses a simple vertical progression (Assigned → In progress → Completed) with current counts, not a gamified score. Show a recent completion card with module and a short excerpt from the teacher's own note.

Use encouraging, respectful language; avoid infantilizing badges, grades, streak pressure, or public rankings. Empty state for a new teacher should explain that assignments will appear when an admin assigns training. Mobile stacks cards and keeps Continue learning near the top.
```

## Screen 11: My training modules

```text
Create the Nurche Teacher My Training page in the shared app shell with My Training active.

Header: title “My training”, helper “Your assigned learning modules and deadlines.” Add tabs or filter chips: All, To do, In progress, Completed, Overdue. Add search by module title and sort by due date. Use module cards with title, category, short description, difficulty, estimated duration, due date, status chip, and a clear action: Start learning, Continue, or Review notes depending on status. Show completion progress in the card only for started modules. Overdue cards show a readable due-date warning without alarm styling.

Include a useful empty state for no assigned modules and a separate empty state for each filter. Responsive layout is a two-column desktop grid and a one-column mobile list.
```

## Screen 12: Training module detail and completion

```text
Create the Nurche Teacher module detail screen in the shared shell with My Training active. This screen is opened only from one of the signed-in teacher's assigned modules.

Header: breadcrumb “My Training / Lesson Planning Foundations”, category, module title, short description, difficulty, estimated duration, assigned date, and due date. Add a status panel showing Assigned/In progress/Completed. Main content uses a readable article column with learning objectives as a checklist and training content with clear heading hierarchy, comfortable line length, and optional callout blocks. Keep a slim side panel on desktop with deadline, duration, and a “Mark as started” action if not started.

At the end of the content show a completion section: heading “What did you learn?”, a required multiline notes field with helper “Share the key ideas you will use in a live class.”, character/required guidance, and primary “Complete module” button. Submit opens a concise confirmation dialog; on success show completed state, saved notes with timestamp, and a link back to My Training. Do not allow completion without notes. Repeated completion should show saved completion state instead of another active submit button.

Mobile moves the side panel above the article and makes the completion action full width.
```

## Screen 13: Teacher profile and history

```text
Create the Nurche Teacher My Profile page in the shared shell with My Profile active.

Top profile card: initials avatar, teacher full name, email, department, joining date, and Edit profile action. Show personal contact fields with clear labels. Below, a “Training history” section lists completed modules newest first with category, completed date, duration, and a View notes action. A separate “Current assignments” section lists pending/in-progress modules and deadlines. Add a compact overall progress summary with completed/assigned and percent.

Edit profile opens a right-side drawer or focused inline form for full name, phone, department, and joining date with Save/Cancel, field validation, and success feedback. Do not expose another teacher's information or allow the teacher to edit role, account status, assignments, or completion records. Mobile uses stacked profile and history cards.
```

## Screen 14: Admin creates teacher account

```text
Create the Nurche admin-managed Create Teacher account experience using the shared app shell with Teachers active. This screen is only for an authenticated admin; it is not a public sign-up page.

Use a focused page or drawer titled “Add teacher” with explanatory line “Create an account so this teacher can access assigned training.” Fields: full name, work email, temporary password with visibility toggle and strength hint, phone number, department, and joining date. Show required markers and inline errors. Include a short privacy/security note that the temporary password should be shared directly with the teacher. Actions are Cancel and primary “Create teacher”. On success show a confirmation with the teacher name/email and actions “View teacher” and “Assign training”. Do not display a generated password after save unless the admin intentionally entered it and the design makes its visibility explicit.

Reuse the same open-book/lesson-plan visual language as the login illustration in a small static side illustration; keep the form dominant. On mobile show the illustration as a small header accent.
```

## Motion and handoff notes

- Reserve full illustrated motion for sign-in and the admin-managed add-teacher entry experience. Keep authenticated dashboards mostly still; use only brief state transitions for tabs, drawers, toasts, progress fills, and loading skeletons.
- Use 150–220ms ease-out transitions for hover/focus/drawer states. Avoid parallax on data tables and avoid animating the whole page on route changes.
- Honor `prefers-reduced-motion`; replace looping motion with a still frame and remove nonessential transitions.
- Ask Stitch to generate consistent desktop and mobile variants for each prompt and preserve the same sidebar, top bar, typography, status colors, and control styles.
- Keep all interactions tied to the backend workflows: login, admin-created teacher accounts, module CRUD, assignments, start, completion notes, and progress. Do not draw controls for unsupported workflows.
