# Sales Task Management Tool — Product Requirements Document

**Version:** 1.1
**Date:** March 23, 2026
**Status:** Ready for implementation — CONDITIONAL: Open Questions #1 and #2 (HIGH impact) must be resolved by product owner before development begins. Implementation may proceed for all requirements not dependent on those answers.
**Target:** Claude Code (AI coding agent)
**Framework:** Next.js App Router, SQLite via better-sqlite3, Tailwind CSS
**Deployment:** Replit

---

## 1. Problem Statement

Retail CPG sellers receive Salesforce pipeline data as CSV exports but lack a lightweight tool to organize deals by value and track deal-closing tasks against each opportunity. Today, sellers manually process CSV exports in spreadsheets, losing task context across sessions and lacking a prioritized view of their highest-value deals. This tool provides a single-screen "Today" dashboard that auto-prioritizes by deal value and due date, with manual task CRUD against each opportunity — replacing the spreadsheet workflow for 4 sellers managing ~107 opportunities (~$47M pipeline).

**Core bet:** Sellers will adopt a purpose-built task tracker over spreadsheets if it (a) imports their existing Salesforce CSV with one click and (b) surfaces a prioritized daily view they'd otherwise build manually.

**What this is NOT:** This is not a Salesforce replacement, a CRM, or a multi-tenant SaaS product. It is a single-team internal tool with no authentication, no real-time Salesforce sync, and no mobile requirement.

---

## 2. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Weekly active sellers | 3 of 4 sellers use the tool at least once per week within 4 weeks of launch | `page_views` table with seller_id + timestamp |
| Task creation rate | ≥10 tasks created per seller per week after week 2 | COUNT on tasks table grouped by seller per week |
| Import success rate | ≥95% of CSV uploads complete without error | Log import attempts and outcomes |
| Time to first task | <5 minutes from CSV upload to first task created | Timestamp delta between import and first task creation |
| Abandonment signal | If <2 sellers use the tool weekly after 4 weeks, stop investing | Weekly query on page_views |

**Measurement method:** All metrics are measured via manual SQL queries run against the SQLite database file (`./data/sales-tasks.db`) by the product owner. No built-in dashboard or scheduled reporting in v1. Sample queries should be documented in a `docs/metrics-queries.sql` file during implementation.

---

## 3. User Stories

### US-1: Import Salesforce Data
**As a** seller, **I want to** upload my Salesforce CSV export **so that** my accounts and opportunities are loaded into the tool without manual data entry.

**Acceptance Criteria:**
- I can upload a `.csv` file from the browser
- The system skips metadata preamble rows and finds the header row automatically
- After parsing, I see a summary (seller count, account count, opportunity count, total pipeline value) before confirming
- On confirmation, records are persisted to the database
- I am redirected to my "Today" dashboard after import

### US-2: View Prioritized Deals
**As a** seller, **I want to** see my highest-value deals and most urgent tasks on a single dashboard **so that** I know what to work on today.

**Acceptance Criteria:**
- On login/seller selection, I land on a "Today" dashboard
- I see: overdue tasks (red), tasks due this week, unscheduled tasks (no due date), and top 5 deals by value
- Opportunities are always sorted by deal size descending
- Empty/null fields display as "—", not blank or broken

### US-3: Create Tasks Against an Opportunity
**As a** seller, **I want to** add tasks to a specific opportunity **so that** I can track what needs to happen to close the deal.

**Acceptance Criteria:**
- From the opportunity detail page, I can add a task with title (required), owner, due date, and status
- The task appears in the task list immediately after save
- Missing optional fields are stored as null and displayed as "—"

### US-4: Manage Existing Tasks
**As a** seller, **I want to** edit, complete, and delete tasks **so that** my task list stays current.

**Acceptance Criteria:**
- I can edit any task field inline
- I can toggle a task to "completed" — it becomes visually distinct (strikethrough or muted) but remains visible
- I can delete a task only after confirming via a dialog
- All changes persist immediately (no silent data loss)

### US-5: Switch Between Sellers
**As a** user, **I want to** switch between seller profiles **so that** I can view any seller's pipeline and tasks.

**Acceptance Criteria:**
- A persistent nav-bar dropdown lists all sellers
- Selecting a seller reloads the dashboard for that seller
- The selected seller persists across page navigations within the session

### US-6: Export Data
**As a** seller, **I want to** export my tasks and opportunities as CSV **so that** I can share them or use them offline.

**Acceptance Criteria:**
- I can export all tasks for the selected seller as a `.csv` file
- I can export all accounts and opportunities for the selected seller as a `.csv` file
- The file downloads in the browser
- Export includes: account name, opportunity name, deal size, stage, task title, owner, due date, status

---

## 4. Functional Requirements

### REQ-001: Seller Auto-Creation from CSV (No Seed Data)
**What:** The app starts with zero sellers and zero data. Sellers are created automatically during CSV import when the "Opportunity Owner" column is parsed (see REQ-004). There is no hardcoded seed data.
**Inputs:** None on first startup; seller names come from CSV imports.
**Outputs:** Empty `sellers` table on first run; populated after first CSV import.
**First-Run UX:** When no sellers exist in the database, the app shows a full-page empty state with an "Import CSV" call-to-action (a plus icon + "Add data" label that opens a file picker). After successful import, redirect to the first seller's dashboard (alphabetically).
**Acceptance Criteria:**
- `CREATE TABLE IF NOT EXISTS` with schema version marker
- On first run, sellers table is empty
- Sellers are created only via CSV import (REQ-004 auto-detection)
- The import CTA is always accessible from the nav bar (for re-imports)
**Edge Cases:**
- Database file is deleted: full re-creation on next startup (empty)
- App opened with no sellers: show import empty state, not an empty dashboard

### REQ-002: CSV File Upload
**What:** Accept a `.csv` file upload via a browser form. Validate file type, size, and encoding before processing.
**Inputs:** Multipart form upload; file must be `.csv`, max 10MB.
**File validation:** Check file extension (must end in `.csv`, case-insensitive). Do not rely on MIME type (browsers inconsistently report `text/csv` vs `application/vnd.ms-excel`). Do not content-sniff.
**Encoding validation:** Attempt to decode the file as UTF-8. If decoding fails (invalid byte sequences), return error `{"error": "unsupported_encoding", "message": "File must be UTF-8 encoded. Please re-export your CSV as UTF-8."}`. Strip BOM marker if present.
**Outputs:** Parsed data passed to the import pipeline (REQ-003).
**API (Preview):** `POST /api/import/preview` — `Content-Type: multipart/form-data`. Enforce body size limit during multipart parsing by terminating reads at 10MB (see REQ-019 for detail on how size enforcement integrates with multipart parsing). Response: `Content-Type: application/json`. Returns parsed preview and a server-generated `import_token` (UUID). Parsed data is held in a **staging table** (`import_staging`) keyed by `import_token` with a `created_at` timestamp. Cleanup: the confirm endpoint deletes staging rows for the token after commit; a startup job deletes all staging rows older than 10 minutes.
**API (Confirm):** `POST /api/import/confirm` — `Content-Type: application/json`, body: `{"import_token": "<uuid>"}`. The token is single-use: on successful confirm, staging rows are deleted and the token cannot be reused. Concurrent confirm requests for the same token are serialized by `BEGIN IMMEDIATE`; exactly one succeeds, the other returns the expired/invalid error. TTL boundary: tokens are valid while `created_at` is strictly less than 10 minutes ago (exclusive of the boundary). Commits staged data to permanent tables. Returns `{"accounts": N, "opportunities": N, "sellers": N, "total_pipeline_value": N}`. If token is expired, invalid, or already used: `{"error": "invalid_token", "message": "Import session expired or already confirmed. Please re-upload the CSV."}` with HTTP 400.
**Acceptance Criteria:**
- Reject non-CSV files with error `{"error": "invalid_file_type", "message": "Only .csv files are accepted"}`
- Reject files >10MB with error `{"error": "file_too_large", "message": "File must be under 10MB"}`
- On success, return `{"accounts": N, "opportunities": N, "sellers": N, "total_pipeline_value": N}`
**Edge Cases:**
- Empty CSV file: return error `{"error": "empty_file", "message": "The uploaded file contains no data"}`
- CSV with only metadata rows and no data: return error `{"error": "no_data_rows", "message": "No data rows found after header detection"}`
- File with BOM marker: strip BOM before parsing
- Binary/garbled file with `.csv` extension: caught by encoding validation (above)

### REQ-003: CSV Header Detection and Column Mapping
**What:** Scan rows from top to find the header row containing known keywords. Map columns to entity fields using a hardcoded mapping table. Skip metadata preamble rows.
**Inputs:** Parsed CSV rows (via Papa Parse).
**Outputs:** Array of typed opportunity/account objects ready for persistence.
**Column Mapping Table (frozen to `sample-data.csv` format — only add aliases when a real second CSV format appears):**
<!-- DEC: froze alias list to sample-data.csv actuals per ENG-009, removing speculative aliases. Add aliases only when a real CSV requires them, not preemptively. -->
| CSV Column Pattern | Maps To |
|---|---|
| "Account Name" | `account.name` |
| "Opportunity Name" | `opportunity.name` |
| "Total Opportunity Amount", "Amount" | `opportunity.deal_size` |
| "Opportunity Owner" | seller lookup (match by name) |
| "Stage" | `opportunity.stage` |
| "Close Date" | `opportunity.close_date` |
| "Probability" | `opportunity.probability` |
| "Next Step" | `opportunity.next_step` |
| "Lead Source" | `opportunity.lead_source` |
| "Type" | `opportunity.type` |
| "Age" | `opportunity.age` |
| "Created Date" | `opportunity.created_date` |
| "Renewal" | `opportunity.renewal` |
| "Fiscal Period" | `opportunity.fiscal_period` |
**Acceptance Criteria:**
- Header row found by scanning for a row containing ≥3 known keywords (case-insensitive)
- Scan from row 0 downward; use the **first** row that meets the ≥3 keyword threshold. Do not continue scanning after the first match.
- **Header validation:** After detecting the header row, verify that ≥1 data row below it has parseable values for at least one known numeric or date column. If all data rows below the detected header are empty or unparseable, return error `{"error": "invalid_header_alignment", "message": "Detected header row does not align with data. Check that the CSV is not corrupted."}`.
- All rows above the detected header row are discarded
- Column matching is case-insensitive
- Unrecognized columns stored in `opportunity.metadata` as JSON key-value pairs, capped at 20 keys and 4KB total. Excess keys are silently dropped.
- Entirely empty columns are skipped
**Value Parsing Rules:**
- Currency fields: strip `$`, `USD`, `EUR`, `£`, commas → parse as float. **Anomaly warning:** If any parsed deal_size is ≤$100 while the median is >$10,000, include a warning in the preview response: `"warnings": ["N deal sizes appear anomalously small — verify currency format"]`.
- **Numeric format assumption:** US English only — period (`.`) as decimal separator, comma (`,`) as thousands separator. European formats (e.g., `1.234,56`) are not supported and will parse incorrectly. Negative values: leading minus sign (`-100`) is supported; parenthetical notation (`(100)`) is not.
- Percentage fields: strip `%` suffix → divide by 100 → store as 0-1 float
- Date fields: parse flexibly (M/D/YYYY, YYYY-MM-DD, MM/DD/YYYY, D-Mon-YY). **Two-digit year pivot:** 00-49 → 2000-2049; 50-99 → 1950-1999.
- **Date locale assumption:** All dates are US English format (month before day in ambiguous M/D patterns). All parsed dates are stored as date-only strings (YYYY-MM-DD) with no timezone component. "Today" comparisons (REQ-008) use the server's local date.
- Boolean fields ("Renewal"): "Yes"/"True"/"1" → true; everything else → false
**Edge Cases:**
- No header row found (no row with ≥3 known keywords): return error `{"error": "no_header_found", "message": "Could not detect a header row in the CSV"}`
- Currency value is non-numeric after stripping: store as null
- Date value is unparseable: store as null
- Duplicate header names: append a numeric suffix to the duplicate (e.g., "Amount", "Amount_2"). Only the first occurrence is used for known-column mapping; duplicates are stored in metadata.
- Empty header names: skip the column entirely (do not store in metadata)
- Conflicting metadata keys (after normalization): last column value wins

### REQ-004: Seller Auto-Detection from CSV
**What:** For each CSV row, match the "Opportunity Owner" value to a seller record (case-insensitive name match). Create new sellers automatically for unrecognized names.
**Inputs:** Opportunity Owner column value from each CSV row.
**Outputs:** `seller_id` foreign key on each opportunity's account.
**Acceptance Criteria:**
- Match is case-insensitive and trimmed of whitespace
- If no matching seller exists, create one with the owner name and no email
<!-- DEC: chose error-on-missing-owner-column over per-row-assignment-UI because the per-row UI is unspecified (ENG-005), unusable at 107 rows (UX-001), and has no API contract (TC-007). Data integrity > convenience. -->
- If CSV lacks an Opportunity Owner column entirely, return error during preview: `{"error": "missing_owner_column", "message": "CSV must contain an 'Opportunity Owner' column. Re-export from Salesforce with this field included."}`
**Edge Cases:**
- Owner field is empty for a specific row: associate with a seller named "Unassigned"
- Owner name has extra whitespace ("Arnold  Britto"): normalize to single spaces before matching

### REQ-005: Import Transaction Safety and Upsert Policy
**What:** Wrap the entire CSV import (all inserts/updates across sellers, accounts, opportunities) in a single SQLite transaction using `BEGIN IMMEDIATE`.
**Inputs:** Parsed and mapped data from REQ-003.
**Outputs:** Persisted records or full rollback on error.
**Upsert matching:** Account names and opportunity names are normalized before matching: trim whitespace, collapse multiple spaces to one, case-insensitive comparison (use `COLLATE NOCASE` or lower() in SQL).
**Upsert field policy:** On duplicate match, **overwrite all CSV-sourced fields** with incoming values (including null — if the new CSV has an empty field, it overwrites the old value). `opportunity.metadata` is fully replaced (not merged). **Tasks attached to an updated opportunity are preserved unchanged.** The `updated_at` timestamp is set on upsert.
**Re-import behavior:** Upsert updates existing records by name match. Opportunities present in the database but absent from the new CSV are **not deleted** — they remain as-is. This means stale opportunities accumulate; a future version may add a "clean import" option.
**Acceptance Criteria:**
- All-or-nothing: if any row fails, no records are created
- On `SQLITE_BUSY`: retry once after 100ms, then fail with error `{"error": "database_busy", "message": "Database is busy. Please try again."}`
- Duplicate accounts (same normalized name + same seller): update existing record
- Duplicate opportunities (same normalized name + same account): update existing record, preserve attached tasks
**Edge Cases:**
- Two sellers upload simultaneously: `BEGIN IMMEDIATE` serializes writes; one waits, one proceeds
- Import of 0 valid data rows after parsing: return error `{"error": "no_valid_rows", "message": "No valid data rows could be parsed from the CSV"}`

### REQ-006: Import Summary Display
**What:** After CSV parsing (before commit to permanent tables), display a summary table for user confirmation.
**Inputs:** Parsed data from REQ-003.
**Outputs:** UI showing: number of sellers detected, number of accounts, number of opportunities (with count of new vs. existing), total pipeline value (formatted as currency), and any warnings from parsing. A "Confirm Import" button and a "Cancel" button. A visible countdown or "expires in ~N minutes" indicator showing remaining time on the import token.
<!-- DEC: simplified update-count to "new vs existing" counts (name-match-found) per ENG-010, rather than field-level diffing. Spec compliance > precision. -->
**Staging clarification:** The preview step writes parsed data to the `import_staging` temporary table (as defined in REQ-002) for token-based retrieval. This is not a commit to the permanent `accounts`/`opportunities`/`sellers` tables. "Before commit" throughout this requirement refers to the permanent tables. The staging table is an implementation mechanism for the two-request preview/confirm flow and does not constitute confirmed data persistence.
**Acceptance Criteria:**
- Summary is shown before data is committed to permanent tables (`accounts`, `opportunities`, `sellers`)
- "New" count = records with no name match in database; "Existing" count = records that will be updated
- Import is a two-request flow: (1) `POST /api/import/preview` parses and stages data in `import_staging`, returns summary + `import_token`; (2) user reviews summary; (3) `POST /api/import/confirm` with `import_token` moves staged data to permanent tables. "Cancel" discards staged data (or lets TTL expire). See REQ-002 for API contracts.
- User must click "Confirm Import" to persist data to permanent tables
- "Cancel" discards all parsed data with no permanent table changes
- Total pipeline value formatted with `$` and comma separators
**Edge Cases:**
- All deal sizes are null: display total pipeline value as "$0"

### REQ-007: Seller Selector Navigation
**What:** Persistent navigation bar with a seller dropdown. Selecting a seller loads their dashboard.
**Inputs:** User click on dropdown option.
**Outputs:** Dashboard reloads for selected seller.
**Acceptance Criteria:**
- Dropdown lists all sellers from the database, alphabetically sorted
- Selected seller persists in URL query param (`?seller=<id>`) for bookmarkability
- Additionally, the last selected seller is stored in `localStorage` and used as the default when no `?seller=` param is present. If `localStorage` is empty, fall back to first seller alphabetically.
- Seller selector is visible on all pages
**Edge Cases:**
- Invalid seller ID in URL: redirect to default seller (localStorage → first alphabetically)
- No sellers in database: redirect to import page with "Add data" empty state (plus icon + file picker). Do not show an empty dropdown.
- localStorage unavailable (private browsing): fall back to first alphabetically, no error

### REQ-008: "Today" Dashboard
**What:** Default landing page per seller showing overdue tasks, upcoming tasks, unscheduled tasks, and top deals.
**Inputs:** Selected seller ID.
<!-- DEC: changed "single SQL query" to "≤3 queries" per ENG-001 — the three data sections have incompatible WHERE/ORDER/LIMIT clauses. -->
**Outputs:** Four sections: (1) Overdue tasks (due_date < today, status ≠ completed), styled red. (2) Tasks due this week (due_date between today and end of week, status ≠ completed). (3) Unscheduled tasks (due_date IS NULL, status ≠ completed). (4) Top opportunities by deal_size descending — up to 5 (unique opportunities regardless of task count; fewer if the seller has fewer than 5 opportunities).
**Time definitions:** "Today" = server's local date (Date constructor with no timezone offset). "This week" = Monday through Sunday (ISO 8601 week). "End of week" = the coming Sunday (or today if today is Sunday).
**Acceptance Criteria:**
- Page loads with ≤3 SQL queries
- Overdue tasks show opportunity name, task title, owner, days overdue
- "This week" tasks show opportunity name, task title, owner, due date
- Unscheduled tasks show opportunity name, task title, owner, "No due date" label
- Top deals show opportunity name, account name, deal size, stage. Tie-break: opportunity name ascending. Returns up to 5 unique opportunities (not duplicated by task joins); if the seller has fewer than 5 opportunities, all are shown.
- Each item links to the opportunity detail page
**Edge Cases:**
- Seller has no tasks: show "No tasks yet — import a CSV and create tasks to see your daily priorities"
- Seller has no opportunities: show "No opportunities found — import a CSV to get started"
- Seller has 1–4 opportunities: the "Top deals" section displays all of them (fewer than 5 is expected and valid)
- Task has no due_date: appears in "Unscheduled tasks" section (not excluded)

### REQ-009: Opportunity List View
**What:** List all opportunities for the selected seller, sorted by deal_size descending.
**Inputs:** Selected seller ID.
**Outputs:** Table with columns: Opportunity Name, Account Name, Deal Size, Stage, Close Date, Task Count.
**Acceptance Criteria:**
- Sorted by deal_size descending (highest value first) as default and only sort order
- Tie-break for equal deal_size: opportunity name ascending (for stable pagination)
- Deal size formatted as currency ($X,XXX)
- Null deal sizes sort to bottom
- Each row is clickable, navigating to the opportunity detail page
- Account name displayed as a column (no hierarchy grouping)
**Edge Cases:**
- Opportunity with null deal_size: display as "—", sort to bottom
- 100+ opportunities: paginate at 25 per page with numbered pagination controls (page 1, 2, 3…) and Previous/Next buttons. No infinite scroll.

### REQ-010: Opportunity Detail Page
**What:** Display opportunity metadata and its tasks.
**Inputs:** Opportunity ID from URL.
**Outputs:** Top section: opportunity name, account name, deal size, stage, close date, probability, next step, lead source, type. Bottom section: task list with CRUD controls and "Add Task" form.
**Acceptance Criteria:**
- All opportunity fields displayed; null fields shown as "—"
- Metadata section is read-only (imported from CSV)
- Task list sorted by: status (open first, then in_progress, then completed), then by due_date ascending (nulls last within each status group), then by created_at ascending as final tie-break
**Edge Cases:**
- Invalid opportunity ID: show 404 page
- Opportunity with 0 tasks: show empty state with "Add your first task" prompt

**Server Action Error Handling (applies to REQ-011 through REQ-014):** All task mutation server actions return `{success: true, task: {...}}` on success or `{success: false, error: "<code>", message: "<description>"}` on failure. On failure, the UI displays an inline toast notification with the error message. No automatic retry — the user may retry manually. Failed mutations must not alter database state (each mutation is a single SQL statement within a transaction). If the target task no longer exists (deleted by another user), return `{success: false, error: "not_found", message: "This task has been deleted."}` — applies to edit, toggle, and delete actions.

### REQ-011: Task Creation (Manual)
**What:** Form to create a task attached to an opportunity. Fields: title (required, text input), owner (optional, text input), due_date (optional, date picker), status (dropdown: "open" | "in_progress" | "completed", default "open").
<!-- DEC: kept in_progress in the status enum per ENG-008; it is settable via the creation dropdown and inline edit (REQ-012). The toggle (REQ-013) only switches between open/completed. -->
**Inputs:** Form data; `opportunity_id` from URL context.
**Outputs:** New task record in database; task appears in list.
**API:** Server Action (Next.js form action). Validates via Zod schema: `{ title: string (1-500 chars, required), owner: string|null (0-200 chars), due_date: string|null (ISO date), status: "open"|"in_progress"|"completed" }`.
**Acceptance Criteria:**
- Title is required; form shows inline validation error if empty
- `created_at` and `updated_at` set to current UTC timestamp
- After save, task list refreshes via `revalidatePath`
- Submit button is disabled while the server action is in-flight (prevents duplicate creation from double-click)
**Edge Cases:**
- Title with only whitespace: reject with validation error
- Due date in the past: allow (user may be logging overdue tasks)
- Extremely long title (>500 chars): reject with validation error "Title must be 500 characters or fewer" (consistent with Zod schema)

### REQ-012: Task Inline Editing
**What:** Users can click on any task field to edit it inline. Editing saves on blur or Enter key **only if the value has changed** (dirty check).
**Inputs:** Updated field value; task ID.
**Outputs:** Updated task record in database.
**API:** Server Action. Validates using a partial Zod schema: each field is validated individually with the same rules as creation (e.g., title: 1-500 chars, status: enum), but only the submitted field is required — all other fields are omitted from the payload. The server reads the existing record and merges the single updated field.
**Acceptance Criteria:**
- Clicking a task field transforms it into an input/select
- Pressing Enter or clicking away saves the change **only if the value differs from the original** (no save on blur without change)
- Pressing Escape reverts to the previous value
- `updated_at` timestamp is updated on every edit
**Edge Cases:**
- Concurrent edit by another user (same task): last write wins (acceptable for 4 users)
- Network error during save: show inline error message, revert field to last known server value
- Click into field and blur without editing: no save, no network request

### REQ-013: Task Completion Toggle
**What:** Checkbox or toggle on each task to mark it as completed (status → "completed") or re-open it (status → "open").
**Inputs:** Task ID, new status.
**Outputs:** Updated status in database; visual change in UI.
**Acceptance Criteria:**
- Completed tasks render with strikethrough text and muted (gray) styling
- Completed tasks remain visible in the task list (sorted to bottom)
- Toggling back to open restores normal styling
**Edge Cases:**
- Task already in "in_progress": toggling complete skips "in_progress" → goes to "completed"
- Rapid double-click: debounce (≥300ms) to prevent double-toggle; disable toggle while in-flight

### REQ-014: Task Deletion
**What:** Delete button on each task. Requires confirmation before deletion.
**Inputs:** Task ID.
**Outputs:** Task removed from database; removed from UI.
**API:** Server Action. `DELETE` semantic.
**Acceptance Criteria:**
- Clicking delete shows a confirmation dialog: "Delete task '[title]'? This cannot be undone."
- Confirm deletes the task; Cancel dismisses the dialog
- Task list refreshes after deletion
**Edge Cases:**
- Task already deleted (stale UI): return `{success: false, error: "not_found", message: "This task has been deleted."}` per REQ-010. The UI dismisses the confirmation dialog and shows the error toast.
- Deleting the last task on an opportunity: show empty state

### REQ-015: CSV Export — Tasks
**What:** Export all tasks for the selected seller as a downloadable CSV file.
**Inputs:** Seller ID.
**Outputs:** CSV file download with columns: Account Name, Opportunity Name, Deal Size, Task Title, Owner, Due Date, Status, Created At.
**API:** `GET /api/export/tasks?seller_id=<id>` — Response: `Content-Type: text/csv`, `Content-Disposition: attachment; filename="tasks-<seller_name>-<date>.csv"`. Seller name in filename is sanitized: strip all characters outside `[a-zA-Z0-9_-]`, truncate to 50 chars, fall back to "export" if empty. CORS: same-origin only.
**Acceptance Criteria:**
- Includes all tasks across all opportunities for the seller
- Null fields exported as empty string (not "null")
- Deal size exported as raw number (no currency formatting)
- **Formula injection prevention:** Cell values beginning with `=`, `+`, `-`, `@`, `\t`, `\r` are prefixed with a single quote (`'`) in the CSV output.
**Edge Cases:**
- Seller has no tasks: return CSV with headers only
- Task with commas in title: properly quoted per RFC 4180
- CSV generation failure (query error): return JSON error response `{"error": "export_failed", "message": "Failed to generate export"}` with HTTP 500. Do not send partial CSV content — buffer the full response before sending headers.
- Invalid or nonexistent seller_id: return `{"error": "seller_not_found", "message": "Seller not found"}` with HTTP 404.

### REQ-016: CSV Export — Opportunities
**What:** Export all accounts and opportunities for the selected seller as a downloadable CSV file.
**Inputs:** Seller ID.
**Outputs:** CSV file download with columns: Account Name, Opportunity Name, Deal Size, Stage, Close Date, Probability, Next Step, Lead Source, Type, Age, Created Date.
**API:** `GET /api/export/opportunities?seller_id=<id>` — Response: `Content-Type: text/csv`, `Content-Disposition: attachment; filename="opportunities-<seller_name>-<date>.csv"`. Same filename sanitization rules as REQ-015. CORS: same-origin only.
**Acceptance Criteria:**
- Includes all opportunities across all accounts for the seller
- Sorted by deal_size descending (matching the UI sort)
- Null fields exported as empty string
- Formula injection prevention: same rules as REQ-015
**Edge Cases:**
- Seller has no opportunities: return CSV with headers only
- Opportunity with metadata JSON: excluded from export (only named fields exported)
- Invalid or nonexistent seller_id: return `{"error": "seller_not_found", "message": "Seller not found"}` with HTTP 404.

### REQ-017: Page View Tracking
**What:** Log every page view with seller ID and timestamp to measure adoption.
**Inputs:** Seller ID, page path, timestamp (auto-generated).
**Outputs:** Row in `page_views` table.
**Implementation:** Logged in each `page.tsx` server component (not in layout or middleware) to capture both hard and soft navigations accurately.
**Acceptance Criteria:**
- Logged server-side on every page render
- Schema: `id TEXT, seller_id TEXT, page TEXT, viewed_at TEXT (ISO 8601)`
- No PII beyond seller_id
- **Page view insert failures must not block the page response.** Wrap the insert in a try/catch; on failure, log the error (per REQ-020) but render the page normally.
- **Retention:** No automatic purge in v1. At 4 users and ~50 views/day, the table grows ~18K rows/year (~1MB). Acceptable for v1. If storage exceeds 10MB, manually truncate rows older than 90 days.
**Edge Cases:**
- No seller selected (landing page): log with seller_id = null
- High-frequency navigation: log every view (no deduplication needed at this scale)

### REQ-018: Canonical Error Response Shape
**What:** All API route handlers (`/api/*`) use a single JSON error shape. Server actions use the `{success, error, message}` envelope defined in REQ-010.
**Shape (API routes):** `{"error": "<snake_case_error_code>", "message": "<human-readable description>"}`
**HTTP status codes:** 400 (validation), 404 (not found), 413 (file too large), 500 (internal error). Rate limiting (429) is deferred to v2 — not implemented in v1.
**Acceptance Criteria:**
- Every error response from `/api/*` routes uses this shape
- Server actions use the envelope from REQ-010: `{success: false, error: "<code>", message: "<description>"}`
- No stack traces in production error responses

### REQ-019: Middleware Registration Order
**What:** Next.js middleware and API route handlers must register in this order: (1) CORS headers, (2) request body size limit check, (3) route handler logic.
**Acceptance Criteria:**
- CORS: same-origin only; no cross-origin requests allowed
- Body size limit: 10MB for `/api/import`, 1MB for all other routes. **Enforcement method depends on content type:** For non-multipart routes (JSON bodies), enforce by reading the stream incrementally and aborting with HTTP 413 once the limit is exceeded. For multipart routes (`/api/import/preview`), the size limit is enforced *during* multipart parsing — the multipart parser reads the stream and tracks cumulative bytes; if the limit is exceeded mid-parse, parsing is aborted and HTTP 413 is returned. This avoids double-consuming the request body stream. In both cases, the full body is never buffered before checking size.
- All routes return `Content-Type: application/json` unless otherwise specified (export routes return `text/csv`)

### REQ-020: Server-Side Logging
**What:** Structured server-side logging for operational observability.
**Log format:** JSON lines to stdout (compatible with Replit log viewer).
**Log levels:** `info`, `warn`, `error`.
**Logged events:** Import attempts and outcomes (info), SQLITE_BUSY retries (warn), validation failures (warn), unhandled exceptions (error), page view insert failures (warn), staging table cleanup (info).
**Sensitive data:** Do not log deal sizes, account names, opportunity names, or full CSV content. Log only counts, IDs, and error codes.
**Acceptance Criteria:**
- Every logged line is valid JSON with fields: `timestamp`, `level`, `event`, `message`, and optional `context` (object)
- Unhandled exceptions include a sanitized error message (no stack traces in production)

### REQ-021: Health Check Endpoint
**What:** Simple health endpoint for Replit always-on and monitoring.
**API:** `GET /api/health` — returns `{"status": "ok", "timestamp": "<ISO 8601>"}` with HTTP 200.
**Acceptance Criteria:**
- Responds within 100ms
- Does not query the database (pure liveness check)

---

## 5. Non-Functional Requirements

### NFR-001: Response Time
- Page load (server render): <500ms at p95 for up to 500 opportunities per seller
- Task CRUD operations: <200ms at p95 (SQLite local disk)
- CSV import preview (107 rows): <2 seconds at p95
- CSV import confirm (107 rows): <1 second at p95
- "Today" dashboard query: <100ms at p95

### NFR-002: Database
- SQLite via `better-sqlite3` (synchronous API, no async overhead)
- WAL mode enabled for read concurrency
- Database file stored at `./data/sales-tasks.db`
- `CREATE TABLE IF NOT EXISTS` on app startup — no migration framework in v1
- Schema version stored in a `meta` table (`key TEXT PRIMARY KEY, value TEXT`). On startup, if the stored version does not match the app's expected version, log a warning (REQ-020) and continue — no auto-migration. Manual intervention required.

### NFR-003: Deployment Target
- Must run on Replit without modification
- Single `npm run dev` or `npm run start` command to launch
- No external services (no Redis, no Postgres, no external APIs)
- Must support CLI subprocess execution (for future NLP feature)

### NFR-004: Browser Support
- Desktop Chrome, Firefox, Safari (latest 2 versions)
- Responsive layout for desktop (≥1024px viewport)
- Mobile is not required. Tablet (768px–1023px): tables switch to horizontal scroll, navigation remains usable, no content overflow or overlap. Below 768px: no guarantees.

### NFR-005: Data Integrity
- All database writes wrapped in transactions
- `BEGIN IMMEDIATE` for write transactions to prevent concurrent write corruption
- Foreign keys enforced (`PRAGMA foreign_keys = ON`)
- No cascading deletes: deleting an opportunity with tasks returns an error. **Note:** There is no UI for deleting opportunities in v1. Opportunities are managed exclusively via CSV import (REQ-005). Stale opportunities persist; manual DB cleanup is required if needed.

### NFR-006: Security
- No authentication in v1 (internal tool, trusted network)
- All user inputs validated via Zod schemas before database operations
- No raw SQL interpolation — use parameterized queries exclusively
- CSP header: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (Next.js inline scripts); `style-src 'self' 'unsafe-inline'`
- No sensitive data logging (no deal sizes or account names in server logs)

### NFR-007: Concurrent Access
- Support 4 simultaneous users without data corruption
- SQLite WAL mode + `BEGIN IMMEDIATE` handles write serialization
- No optimistic locking required at this scale

### NFR-008: Accessibility Baseline
- All interactive elements (buttons, links, inputs, dropdowns) must have visible focus indicators (outline or ring)
- Form inputs must have associated `<label>` elements
- Confirmation dialogs must trap focus and be dismissible via Escape key
- Loading states: show a spinner or "Saving…" text on async mutations; disable the submit control until complete
- ARIA landmarks not required in v1, but semantic HTML elements (`<nav>`, `<main>`, `<table>`) must be used over generic `<div>`

---

## 6. Scope / Out of Scope

### In Scope (v1)
- CSV import with hardcoded column mapping for known Salesforce format
- Import preview/confirmation step with expiry indicator
- Seller seeding and auto-detection from CSV
- Seller selector with localStorage persistence and "Today" dashboard
- Opportunity list sorted by deal size with stable tie-break
- Opportunity detail with manual task CRUD (create, read, update, delete)
- Task status: open / in_progress (via dropdown) / completed (via toggle)
- CSV export for tasks and opportunities with formula injection prevention
- Page view tracking for adoption measurement
- Null/empty field handling with "—" display
- Server-side structured logging
- Health check endpoint

### Out of Scope (v1 — do NOT build)
- **NLP/AI task parsing** (Claude CLI integration) — deferred until manual task adoption is validated
- **User authentication or login** — no auth, seller selector only
- **Real-time Salesforce sync** — CSV import only, no API integration
- **Fuzzy CSV header matching** — hardcoded mapping; fuzzy matching deferred until a second CSV format appears
- **Duplicate detection on re-import** — upsert by normalized name match handles deduplication; no explicit diff UI
- **Email notifications or reminders**
- **Task dependencies or Gantt charts**
- **Mobile-native app**
- **Multi-tenant SaaS features** (orgs, permissions, billing)
- **Task templates or checklists**
- **Optimistic UI updates** — server-confirmed mutations only
- **Database migration framework** — `CREATE TABLE IF NOT EXISTS` only
- **Account hierarchy/grouping navigation** — flat list with account as a column
- **Search or filtering** beyond seller selection
- **Dark mode or theme customization**
- **Undo/redo for any operation**
- **Bulk task operations** (multi-select, bulk delete, bulk status change)
- **Opportunity editing or deletion UI** — opportunities are CSV-import managed only
- **Team-wide export** — export is per-seller only in v1

---

## 7. Dependencies and Assumptions

### Dependencies
| Dependency | Version | Purpose |
|---|---|---|
| Next.js | 14+ (App Router) | Framework |
| better-sqlite3 | latest | SQLite driver |
| papaparse | latest | CSV parsing |
| zod | latest | Input validation |
| tailwindcss | 3+ | Styling |
| json2csv or @json2csv/plainjs | latest | CSV export generation |

### Assumptions
1. **CSV format is stable:** The Salesforce export format (sample-data.csv: 107 rows, 14 metadata preamble rows, data at row 16) will not change significantly between imports. If it does, a code change is required.
2. **Replit supports better-sqlite3:** Native Node.js addon compilation works on Replit's environment.
3. **4 concurrent users max:** No load beyond 4 sellers using the tool simultaneously.
4. **Single known CSV format:** Only one Salesforce export format needs to be supported in v1.
5. **Sellers are trusted:** No need to restrict data access between sellers — any user can view any seller's data via the dropdown.
6. **sample-data.csv is available** at `./sample-data.csv` as the test fixture and column mapping reference.
7. **No offline usage:** Users always have network access to Replit-hosted app.
8. **Seller names are unique and stable:** Seller matching (REQ-004) relies on exact name match. If two sellers share a name or a seller's name changes in Salesforce, manual database correction is required. Acceptable for 4 known sellers.
9. **UTF-8 CSV encoding:** Salesforce exports are assumed to be UTF-8. Other encodings (UTF-16, Latin-1) are rejected with a clear error.
10. **Server timezone = user timezone:** All date comparisons use server local time. This is acceptable because all 4 sellers are co-located. If users span timezones, dashboard date classification may surprise them.

---

## 8. Open Questions

| # | Question | Impact | Status |
|---|----------|--------|--------|
| 1 | **Workflow validation:** Has anyone observed a seller's actual workflow from CSV export to deal closing? The Socratic questions about real pain points were not answered. Risk: building for perceived vs. real friction. | HIGH — could invalidate the tool's premise | OPEN |
| 2 | **Spreadsheet sufficiency:** For 4 sellers and 107 opportunities, a Google Sheet with conditional formatting may suffice. What specific scenario makes a spreadsheet inadequate at this scale? | HIGH — determines whether this tool should exist | OPEN |
| 3 | **Task templates (v2):** Would pre-built task templates (e.g., "Standard deal closing checklist") be valuable? | LOW — v2 feature | OPEN |
| 4 | **Data residency:** Replit's data storage location and encryption-at-rest posture is unverified. Is legal comfortable with pipeline values and customer account names on Replit infrastructure? | MEDIUM — security/compliance | OPEN |
| 5 | **Claude CLI on Replit:** Cold-start latency and reliability of Claude CLI subprocess execution on Replit is unmeasured. Blocking for the NLP feature (deferred from v1). | LOW (deferred) | OPEN |
| 6 | **Re-import behavior:** When a seller re-imports an updated CSV, should the system merge/update existing records or wipe-and-replace? Current spec says upsert by name match with tasks preserved (REQ-005). If sellers expect clean replacement, a "Replace all data for this seller" option would need to be added. | MEDIUM — data integrity | OPEN |
| 7 | **Feature priority order:** The full feature list was never prioritized by the product owner. Current v1 scope is based on the unified approach analysis, not explicit stakeholder input. | MEDIUM — scope risk | OPEN |