# Plan — Milestone-Based Execution Plan

> Auto-generated: 2026-03-23T22:15:06.352Z

## Prerequisite

Before starting any milestone, ensure dependencies are installed:

```bash
npm install
```

## Milestone 1 (Dependency Layer 0)

### TASK-000: TASK-000-project-scaffolding.md

**Acceptance Criteria:**

- Given a fresh clone, When I run `npm install && npm run dev`, Then the dev server starts without errors
- Given the project structure, When I inspect the root layout, Then it includes the CSS framework setup

**Validation:**
```bash
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine: TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine.md

**Acceptance Criteria:**

- Given a CSV with 14 preamble rows and a header at row 15, when `parseCSV` is called, then the 14 preamble rows are discarded and data rows are parsed
- Given a row containing ≥3 known column keywords (case-insensitive), when `detectHeaderRow` scans, then it returns the index of the **first** matching row and stops scanning
- Given a header row detected but all data rows below are empty/unparseable for numeric/date columns, when validated, then return error `{"error": "invalid_header_alignment", "message": "Detected header row does not align with data. Check that the CSV is not corrupted."}`
- Given `"$1,234,567.89"`, when parsed as currency, then return `1234567.89`
- Given `"75%"`, when parsed as percentage, then return `0.75`
- Given `"3/15/2025"`, when parsed as date, then return `"2025-03-15"`
- Given `"15-Mar-25"` (two-digit year), when parsed as date with pivot rule (00-49→2000s), then return `"2025-03-15"`
- Given `"Yes"`, when parsed as boolean, then return `true`; given `"No"` or `""`, return `false`
- Given deal_size values where some are ≤$100 and median >$10,000, when parsed, then include anomaly warning in `warnings`
- Given unrecognized columns, when mapped, then store in `metadata` (max 20 keys, 4KB total); excess silently dropped

**Validation:**
```bash
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation: TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation.md

**Acceptance Criteria:**

- Given a valid CSV upload, when preview is called, then parsed data is staged in `import_staging` and a UUID token + summary is returned
- Given a valid `import_token`, when confirm is called within 10 minutes, then staged data is passed to the upsert layer (TASK-003) and staging rows are deleted
- Given an expired token (>10 min old, exclusive boundary), when confirm is called, then HTTP 400 with `invalid_token`
- Given two concurrent confirm requests for the same token, when serialized by `BEGIN IMMEDIATE`, then exactly one succeeds and the other gets `invalid_token`
- Given app startup, when the staging cleanup runs, then all staging rows older than 10 minutes are deleted
- Given a file with BOM marker (`\uFEFF`), when uploaded, then BOM is stripped before parsing

**Validation:**
```bash
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-003-seller-detection-upsert: TASK-CSV-IMPORT-EXPORT-003-seller-detection-upsert.md

**Acceptance Criteria:**

- Given parsed opportunities with owner names, when `commitImport` runs, then each unique owner name is resolved to a seller_id (case-insensitive, whitespace-normalized match; create if not found)
- Given an owner field that is empty, when resolving, then associate with seller named "Unassigned" (created if it doesn't exist)
- Given an owner name with extra whitespace ("Arnold  Britto"), when normalizing, then collapse to single spaces and trim before matching
- Given a duplicate account (same normalized name + same seller), when upserting, then update the existing record (overwrite all fields including nulls)
- Given a duplicate opportunity (same normalized name + same account), when upserting, then update the existing record, set `updated_at`, and **preserve all attached tasks unchanged**
- Given opportunity metadata on re-import, when upserting, then fully replace metadata (not merge)
- Given the entire import, when wrapped in `BEGIN IMMEDIATE`, then it is all-or-nothing — any failure rolls back everything
- Given `SQLITE_BUSY` error, when caught, then retry once after 100ms; on second failure return `{"error": "database_busy", "message": "Database is busy. Please try again."}`
- Given 0 valid parsed rows, when `commitImport` is called, then return error `{"error": "no_valid_rows", "message": "No valid data rows could be parsed from the CSV"}`

**Validation:**
```bash
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-004-import-wizard-ui: TASK-CSV-IMPORT-EXPORT-004-import-wizard-ui.md

**Acceptance Criteria:**

- Given a valid CSV file selected, when "Upload" is clicked, then call `POST /api/import/preview` with multipart form data and transition to preview state on success
- Given the preview state, when the summary is displayed, then show sellers, accounts, opportunities (new vs existing), and total pipeline value formatted with `$` and commas
- Given warnings in the preview response, when displayed, then show in a yellow-background box
- Given the preview state, when "Confirm Import" is clicked, then call `POST /api/import/confirm` with the `import_token` and transition to result state
- Given the preview state, when "Cancel" is clicked, then discard token and return to upload state (no API call needed — TTL handles cleanup)
- Given an expired token (countdown reaches 0), when displayed, then show "Import session expired" message and return to upload state
- Given all deal sizes are null, when displaying total pipeline value, then show "$0"
- Given a network error on either request, when caught, then display error message with a "Try Again" button

**Validation:**
```bash
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-005-csv-export: TASK-CSV-IMPORT-EXPORT-005-csv-export.md

**Acceptance Criteria:**

- Given a valid seller_id with tasks, when `GET /api/export/tasks` is called, then return a CSV file containing all tasks across all opportunities for that seller
- Given a valid seller_id with opportunities, when `GET /api/export/opportunities` is called, then return a CSV file sorted by deal_size descending (nulls last)
- Given null fields in any record, when generating CSV, then export as empty string (not the literal string "null")
- Given deal_size values, when exporting, then output raw numbers with no currency formatting
- Given a cell value starting with `=`, when generating CSV, then prefix with `'` (e.g., `=SUM(A1)` → `'=SUM(A1)`)
- Given a seller with no tasks/opportunities, when exporting, then return CSV with headers only (no data rows)
- Given an opportunity with metadata JSON, when exporting opportunities, then exclude metadata (only named fields exported)
- Given a seller name "Arnold Britto", when generating filename, then produce `tasks-Arnold-Britto-2026-03-23.csv`
- Given a seller name with special characters, when sanitizing, then strip to `[a-zA-Z0-9_-]`, truncate to 50 chars, or fall back to "export"

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer: TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer.md

**Acceptance Criteria:**

- Given the tasks table has 3 tasks (open, in_progress, completed) for an opportunity, when `getTasksByOpportunityId` is called, then tasks are returned sorted: open first, then in_progress, then completed; within each group by due_date ASC (nulls last), then created_at ASC
- Given valid task creation input, when `createTask` is called, then a new row is inserted with a UUID `id`, UTC `created_at`/`updated_at`, and the row is returned
- Given a task ID that exists, when `updateTask` is called with `{title: "new"}`, then only `title` and `updated_at` are changed
- Given a task ID that does not exist, when `updateTask` is called, then `null` is returned (no error thrown)
- Given a task ID that does not exist, when `deleteTask` is called, then `false` is returned
- Given the `taskCreateSchema`, when input `{title: "   "}` is validated, then it rejects (trim + min 1)
- Given the `taskUpdateSchema`, when an empty object is validated, then it rejects ("At least one field required")

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page: TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page.md

**Acceptance Criteria:**

- Given a valid opportunity ID with 3 tasks, when navigating to the detail page, then the opportunity metadata is displayed with all 9 fields and tasks are listed in correct sort order
- Given an opportunity with null `deal_size` and null `next_step`, when the page renders, then those fields show "—"
- Given an invalid opportunity ID, when navigating to the detail page, then the 404 page is shown
- Given an opportunity with 0 tasks, when the page renders, then the empty state "Add your first task" prompt is shown
- Given the metadata section, when rendered, then all fields are read-only (no edit controls)

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form: TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form.md

**Acceptance Criteria:**

- Given the form is displayed, when a user enters a title and clicks "Add Task", then a new task is created and appears in the task list
- Given an empty title, when the form is submitted, then an inline validation error "Title is required" is shown and no network request occurs (client-side Zod check)
- Given a title of "   " (whitespace only), when submitted, then the server action rejects with a validation error (Zod trims + min 1)
- Given a title > 500 characters, when submitted, then the error "Title must be 500 characters or fewer" is shown
- Given the submit button, when a server action is in-flight, then the button is disabled (prevents double-click)
- Given a successful creation, when the action completes, then `created_at` and `updated_at` are set to current UTC timestamp
- Given a due date in the past, when submitted, then it is accepted (no past-date restriction)

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing: TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing.md

**Acceptance Criteria:**

- Given a task in viewing mode, when the user clicks the title field, then it transforms into a text input with the current value
- Given an edited title field, when the user presses Enter, then the update is saved and the field returns to viewing mode with the new value
- Given an edited field, when the user presses Escape, then the field reverts to the original value
- Given a field that was focused but not changed, when the user blurs, then no network request is made
- Given a successful update, when the action completes, then `updated_at` is updated to the current UTC timestamp
- Given a network error during save, when the action fails, then an inline error message is shown and the field reverts to the last known server value
- Given a task that was deleted by another user, when the user tries to save an edit, then `{success: false, error: "not_found", message: "This task has been deleted."}` is returned and an error toast is shown

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-completion-toggle: TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-completion-toggle.md

**Acceptance Criteria:**

- Given an open task, when the user clicks the checkbox, then the task status changes to "completed", the checkbox shows as checked, and the task text renders with strikethrough + muted gray
- Given a completed task, when the user clicks the checkbox, then the task status changes to "open", strikethrough is removed, and normal styling is restored
- Given a task with status "in_progress", when the user clicks the checkbox, then the status changes to "completed" (skips in_progress → open)
- Given a rapid double-click (< 300ms), when the second click occurs, then it is ignored (checkbox is disabled while in-flight)
- Given a completed task in the task list, when the list renders, then completed tasks are sorted to the bottom

**Validation:**
```bash
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-006-task-deletion: TASK-OPPORTUNITY-TASK-MANAGEMENT-006-task-deletion.md

**Acceptance Criteria:**

- Given a task, when the user clicks the delete button, then a confirmation dialog appears with "Delete task '[title]'? This cannot be undone."
- Given the confirmation dialog is open, when the user clicks "Confirm", then the task is deleted and removed from the list
- Given the confirmation dialog is open, when the user clicks "Cancel" or presses Escape, then the dialog closes and the task is unchanged
- Given the last task on an opportunity is deleted, when the list refreshes, then the empty state "Add your first task" is shown
- Given a task that was already deleted by another user, when the user confirms deletion, then `{success: false, error: "not_found", message: "This task has been deleted."}` is returned, the dialog closes, and an error toast is shown

**Validation:**
```bash
npm run lint
```

### TASK-SELLER-DASHBOARD-001-seller-data-layer: TASK-SELLER-DASHBOARD-001-seller-data-layer.md

**Acceptance Criteria:**

- Given a fresh database with no sellers, when `hasSellers()` is called, then it returns false
- Given sellers created by CSV import, when `getAllSellers()` is called, then sellers are returned sorted alphabetically by name
- Given no sellers in the database, when the app root page loads, then the import empty state is shown (plus icon + "Add data" file picker)
- Given sellers exist after import, when the root page loads, then redirect to the first seller's dashboard

**Validation:**
```bash
npm run lint
```

### TASK-SELLER-DASHBOARD-002-seller-selector-navigation: TASK-SELLER-DASHBOARD-002-seller-selector-navigation.md

**Acceptance Criteria:**

- Given sellers exist in the database, when the page loads with no `?seller=` param, then the dropdown defaults to localStorage value or first alphabetically
- Given a user selects a seller from the dropdown, when the selection changes, then the URL updates to `?seller=<id>` and localStorage is written
- Given an invalid seller ID in the URL, when the page loads, then redirect to the default seller
- Given no sellers in the database, when the page loads, then redirect to import page with "Add data" empty state
- Given localStorage is unavailable (private browsing), when the page loads with no URL param, then fall back to first seller alphabetically without errors
- Given any page in the app, when rendered, then the seller selector is visible in the navigation bar

**Validation:**
```bash
npm run lint
```

### TASK-SELLER-DASHBOARD-003-today-dashboard: TASK-SELLER-DASHBOARD-003-today-dashboard.md

**Acceptance Criteria:**

- Given overdue tasks, then show opportunity name, task title, owner, days overdue (red styling)
- Given this-week tasks, then show opportunity name, task title, owner, due date
- Given unscheduled tasks, then show opportunity name, task title, owner, "No due date" label
- Given ≥5 opportunities, then top deals shows exactly 5 unique opportunities by deal_size DESC, tie-break name ASC
- Given 1–4 opportunities, then top deals shows all of them
- Given no tasks, then show "No tasks yet — import a CSV and create tasks to see your daily priorities"
- Given no opportunities, then show "No opportunities found — import a CSV to get started"
- Given each item, when clicked, then navigate to `/opportunities/<id>`
- Given the page load, then ≤3 SQL queries are executed

**Validation:**
```bash
npm run lint
```

### TASK-SELLER-DASHBOARD-004-opportunity-list-view: TASK-SELLER-DASHBOARD-004-opportunity-list-view.md

**Acceptance Criteria:**

- Given opportunities, then sorted by deal_size DESC (highest first), tie-break name ASC
- Given null deal_size, then display as "—" and sort to bottom
- Given deal_size 1234567.89, then display as "$1,234,567.89"
- Given >25 opportunities, then paginate at 25/page with numbered controls + Previous/Next
- Given page 2 selected, then show opportunities 26–50
- Given a row click, then navigate to `/opportunities/<id>`
- Given table columns: Opportunity Name, Account Name, Deal Size, Stage, Close Date, Task Count

**Validation:**
```bash
npm run lint
```

### TASK-SELLER-DASHBOARD-index: Seller Dashboard — Task Index

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-001-database-initialization: TASK-SERVER-INFRASTRUCTURE-001-database-initialization.md

**Acceptance Criteria:**

- Given the app starts for the first time, when `getDb()` is called, then the database file is created at `./data/sales-tasks.db` with WAL mode, foreign keys enabled, and all tables present
- Given the app starts and tables already exist, when `getDb()` is called, then no errors occur and no data is lost
- Given a write function is passed to `withTransaction()`, when it throws, then the transaction is rolled back and the error is re-thrown
- Given two concurrent write transactions, when both use `BEGIN IMMEDIATE`, then one waits (up to `busy_timeout`) rather than corrupting data
- Given the schema version in `meta` differs from the app's expected version, when the app starts, then a warning is logged but the app continues normally

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-002-structured-logging: TASK-SERVER-INFRASTRUCTURE-002-structured-logging.md

**Acceptance Criteria:**

- Given a call to `logger.info("import_started", "CSV import initiated", {seller_id: "abc"})`, when executed, then stdout receives one valid JSON line with all required fields
- Given a call to `logger.error(...)` with an Error in context, when `NODE_ENV=production`, then no stack trace appears in the output
- Given a call to `logger.error(...)` with an Error in context, when `NODE_ENV=development`, then the stack trace IS included for debugging
- Given context containing `deal_size`, `account_name`, or `opportunity_name` keys, when logged, then those keys are stripped from the output and a warning is logged

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-003-canonical-error-shape: TASK-SERVER-INFRASTRUCTURE-003-canonical-error-shape.md

**Acceptance Criteria:**

- Given a call to `apiError(400, "validation_error", "Title is required")`, when the response is read, then the body is `{"error":"validation_error","message":"Title is required"}` with status 400 and `Content-Type: application/json`
- Given a call to `actionError("not_found", "Opportunity not found")`, when the result is inspected, then it equals `{success: false, error: "not_found", message: "Opportunity not found"}`
- Given a ZodError with multiple issues, when `formatZodError()` is called, then it returns a comma-separated string of human-readable issue messages
- Given any error response, when inspected, then no stack trace or internal path information is present

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-004-middleware-cors-bodysize-csp: TASK-SERVER-INFRASTRUCTURE-004-middleware-cors-bodysize-csp.md

**Acceptance Criteria:**

- Given a request to `/api/health` with `Origin: https://different-domain.com`, when middleware runs, then the response is 403 with `{"error":"cors_rejected","message":"Cross-origin requests not allowed"}`
- Given a same-origin request to any `/api/*` route, when the response is sent, then it includes `Content-Security-Policy` and `X-Content-Type-Options` headers
- Given a POST to `/api/tasks` with a 2MB JSON body, when `enforceBodySize` runs with 1MB limit, then a 413 error is returned before the full body is buffered
- Given a POST to `/api/import/preview` with a 5MB body, when the route uses the 10MB limit, then the request proceeds normally
- Given any API response (non-CSV), when inspected, then `Content-Type` is `application/json`

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-005-health-check-endpoint: TASK-SERVER-INFRASTRUCTURE-005-health-check-endpoint.md

**Acceptance Criteria:**

- Given a GET request to `/api/health`, when the server is running, then the response is HTTP 200 with body `{"status":"ok","timestamp":"<valid ISO 8601>"}` and `Content-Type: application/json`
- Given a GET request to `/api/health`, when measured, then the response time is under 100ms at p95
- Given the database is locked or corrupted, when `/api/health` is called, then it still returns 200 (no DB dependency)

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-006-page-view-tracking: TASK-SERVER-INFRASTRUCTURE-006-page-view-tracking.md

**Acceptance Criteria:**

- Given a call to `trackPageView("seller-1", "/dashboard")`, when the database is available, then a row is inserted into `page_views` with the correct seller_id, page, and ISO 8601 timestamp
- Given a call to `trackPageView(null, "/")`, when the database is available, then a row is inserted with `seller_id = null`
- Given a database error during insert (e.g., disk full, locked beyond timeout), when `trackPageView()` is called, then it logs a warning and returns without throwing
- Given 50 calls per day for 365 days, when the table is queried, then ~18K rows exist (~1MB) — acceptable per spec

**Validation:**
```bash
npm run lint
```

### TASK-SERVER-INFRASTRUCTURE-007-frontend-baseline-configuration: TASK-SERVER-INFRASTRUCTURE-007-frontend-baseline-configuration.md

**Acceptance Criteria:**

- Given the app is loaded on a 1024px+ viewport, when inspecting the layout, then the page uses `<main>` and `<nav>` semantic elements
- Given an interactive element (button, link, input) receives focus via keyboard, when inspected, then a visible focus indicator (outline or ring) is displayed
- Given a table is rendered on a 768–1023px viewport, when the table exceeds viewport width, then it scrolls horizontally without content overflow or overlap
- Given the page load is measured with 500 opportunities, when measured at p95, then server render completes in under 500ms (NFR-001 — this task sets the structural foundation; actual query performance depends on data layer tasks)

**Validation:**
```bash
npm run lint
```

### Milestone 1 Gate

```bash
# All tests must pass before proceeding to next milestone
npm run lint
```

## Milestone 2 (Integration Verification)

### TASK-007: TASK-007-integration-smoke-test.md

**Acceptance Criteria:**

- Given a fresh install (`rm -rf node_modules && npm install`), When I run `npm run dev`, Then the server starts within 30 seconds
- Given the running server, When I request each route, Then each returns a non-error status:
  - `/` (home/dashboard) returns 200
  - `/sellers/[sellerId]/opportunities` returns 200
  - `/sellers/[sellerId]/opportunities/[opportunityId]` returns 200
  - `/api/health` returns 200
  - `/api/sellers` returns 200
  - `POST /api/import/preview` returns 200 (with valid CSV)
  - `POST /api/import/confirm` returns 200 (with valid token)
  - `GET /api/export/tasks?seller_id=X` returns 200
  - `GET /api/export/opportunities?seller_id=X` returns 200
- Given a fresh database (delete any local DB), When the app starts, Then it initializes without errors and critical flows work
- Given the full test suite, When I run `npm test`, Then all tests pass with 0 failures

**Validation:**
```bash
npm run lint
```

### Milestone 2 Gate

```bash
npm run lint
npm test
```

## Rules

1. Follow milestone order strictly — do not skip ahead
2. Run validation commands after completing each task
3. Stop and report if 3 consecutive task failures occur
4. Do not modify tasks from future milestones while working on current
5. Mark each task complete in Documentation.md as you finish
