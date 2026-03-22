# Sales Task Management Tool — Product Requirements Document

**Project:** Retail CPG Sales Task Manager
**Version:** 3.0 (MVP — round-2 adversarial-review consolidation)
**Date:** March 19, 2026
**Status:** Engineering Spec — Pending Pre-Sprint Spikes (see Open Questions)

---

## 1. Problem Statement


1. **Deal prioritization is invisible.** Salesforce's default views don't surface deals sorted by value. Sellers waste time navigating instead of focusing on their highest-value opportunities.
2. **Task creation is tedious.** Salesforce's multi-field task form discourages sellers from logging action items. Tasks end up in notes, email, or memory — leading to dropped follow-ups on high-value deals.

This tool ingests Salesforce CSV exports, displays a value-sorted deal dashboard, and provides lightweight task management (manual CRUD in v1, natural language parsing in v2) so sellers spend less time on admin and more time closing deals.
**What this tool is NOT:** a Salesforce replacement, a real-time CRM sync, or a multi-tenant SaaS platform. It is a single-team internal tool deployed on Replit.

---

## 2. Success Metrics

| Metric | Target (30 days post-launch) | Measurement |
|--------|------------------------------|-------------|
| Weekly active sellers | 3 of 4 sellers use the tool at least once per week | Access log table (see schema below) |
| Tasks created per seller per week | ≥ 3 tasks per active seller | Database query |
| CSV re-imports per seller per month | ≥ 2 (indicates ongoing use, not one-time curiosity) | Import log table |
| Task completion rate | ≥ 40% of created tasks marked completed within 14 days | Database query |
| **Kill criterion** | If fewer than 2 sellers use the tool weekly after 30 days, stop investing | — |

**Access log schema (REC-019, REC-010 metric integrity):** The application logs one row per page navigation to an `access_log` table: `{ id TEXT PK, seller_id TEXT, path TEXT, timestamp TEXT DEFAULT datetime('now') }`. **Logging scope:** Only seller-scoped pages (paths matching `/sellers/[id]/*`) are logged — non-seller pages (e.g., `/sellers` picker, `/`) are excluded. The `seller_id` is extracted from the URL path, not from a session. Rows with null `seller_id` are never written. Retention: 90 days, pruned on startup. KPI query: `SELECT DISTINCT seller_id FROM access_log WHERE timestamp > datetime('now', '-7 days') AND seller_id IS NOT NULL`. The `IS NOT NULL` guard is defense-in-depth — the logging scope ensures no null rows, but the query is safe regardless.

<!-- REVIEW: ANNOTATION-001 [COMPLETENESS] Resolved — access_log table defined above with schema, retention, and query path. -->

---

## 3. User Stories

### US-1: Import Salesforce data
**As a** seller, **I want to** upload a CSV export from Salesforce **so that** my accounts, opportunities, and pipeline data appear in the tool without manual data entry.

**Acceptance criteria:**
- I can drag-and-drop or file-pick a CSV file
- The system shows me detected column mappings before importing
- I see a preview of the first 5 parsed rows before confirming
- After import, I see a summary: number of accounts, opportunities, and total deal value
- If I re-import a CSV, existing records are updated (not duplicated) by match key (see REQ-004)
- Rows with missing optional fields are imported with nulls. Rows missing required fields (opportunity name, seller) are skipped and reported in the import summary (see REQ-004 for required vs optional field rules).

### US-2: View deals sorted by value
**As a** seller, **I want to** see my opportunities sorted by deal size (highest first) **so that** I focus on closing my biggest deals.

**Acceptance criteria:**
- After selecting my seller profile, I see a "Today" dashboard with top deals by value, overdue tasks, and tasks due this week
- I can drill down: Seller → Account → Opportunity → Tasks
- Opportunities within an account are always sorted by deal_size descending
- Deal size, stage, and close date are visible without clicking into the opportunity

### US-3: Create and manage tasks
**As a** seller, **I want to** create, edit, complete, and delete tasks on an opportunity **so that** I track follow-up actions against my deals.

**Acceptance criteria:**
- I can add a task with title, owner, and due date from the opportunity page
- I can edit any task field inline
- I can mark a task complete; completed tasks are visually distinct but still visible
- I can delete a task after a confirmation prompt
- Changes persist immediately — no silent data loss

### US-4: Export my data
**As a** seller, **I want to** export my tasks and opportunities as a CSV **so that** I can share status with my manager or work offline.

**Acceptance criteria:**
- I can export all tasks for my seller profile as CSV
- I can export all accounts and opportunities for my seller profile as CSV
- The export file downloads directly in my browser
- Export includes: account name, opportunity name, deal size, stage, task title, owner, due date, status

### US-5: Switch between seller profiles
**As a** user, **I want to** switch between seller views **so that** I can see any seller's pipeline (no authentication in v1).

**Acceptance criteria:**
- A seller selector is always accessible in the navigation
- Selecting a seller immediately shows that seller's dashboard
- The 4 known sellers are pre-seeded; new sellers are auto-created from CSV imports

---

## 4. Functional Requirements

### REQ-001: Seller Seeding and Auto-Creation
**What:** The system pre-seeds 4 sellers (Arnold Britto, Shwetha Vincy, Gautam Kotwal, Prerana) on first run. New sellers are auto-created when a CSV contains an unrecognized Opportunity Owner name.
**Inputs:** None (seeding); CSV `Opportunity Owner` column value (auto-creation).
**Outputs:** Seller record with `id` (auto-generated UUID), `name`, `email` (null if unknown).
**Acceptance criteria:**
- On fresh database initialization, 4 seller records exist
- Case-insensitive name matching prevents duplicate sellers ("arnold britto" matches "Arnold Britto")
- Auto-created sellers have null email
**Edge cases:**
- CSV row with empty Opportunity Owner: the import wizard (REQ-003 Step 2) prompts the user to select a default seller for all rows with missing owners. This selection is **required** — the "Confirm Import" button is disabled until a default seller is chosen or all rows have non-empty owners. If the user cancels the import wizard, no data is imported.
- Seller name with extra whitespace: trim before matching
- Two CSV rows with slightly different names for the same person (e.g., "Arnold B." vs "Arnold Britto"): treated as separate sellers; manual merge is out of scope for v1
<!-- DEC: TC-004 raised Unicode normalization (composed vs decomposed accents, smart apostrophes). For v1 with 4 known English-name sellers, we apply trim + case-insensitive only. Full Unicode NFC normalization is deferred to v2 — the risk is low for this user base and the implementation cost is disproportionate. -->

### REQ-002: CSV File Upload
**What:** The system accepts CSV file uploads via drag-and-drop or file picker on the import page. Only `.csv` files are accepted.
**Inputs:** A `.csv` file (UTF-8 encoded, up to 10MB).
**Outputs:** Parsed data passed to the import wizard (REQ-003).
**Acceptance criteria:**
- File picker accepts only `.csv` extension
- Files > 10MB are rejected with an error message before parsing. **Server-side enforcement:** the server rejects request bodies exceeding 10MB with HTTP 413 and error code `VALIDATION_ERROR`.
<!-- REVIEW: ANNOTATION-002 resolved — server-side size check specified. -->
- Non-UTF-8 files are handled gracefully (best-effort parsing, warn on encoding issues)
- Malformed CSVs (unclosed quotes, embedded null bytes, extreme column count drift) are caught by Papa Parse's error handling. If Papa Parse returns errors, the wizard halts at Step 1 and displays: "This file could not be parsed. Please check the CSV format and try again." with the first 3 parser errors listed. No partial data is passed forward.
**Edge cases:**
- Empty file: show error "The uploaded file is empty"
- File with only headers and no data rows: show error "No data rows found"
- File with Windows line endings (CRLF): parsed correctly

### REQ-003: Dynamic CSV Parsing with Import Wizard
**What:** A 4-step guided import wizard: (1) drop file, (2) show detected column mappings, (3) preview first 5 rows, (4) confirm and import. The parser uses exact header matching against known Salesforce column names. Unrecognized headers are stored as opportunity metadata (see "Unknown columns" below). Fuzzy matching is deferred to Week 2.
**Outputs:** Structured records ready for database upsert; a mapping log of every column mapping decision (including unrecognized columns mapped to metadata).

**Wizard client-server boundary (REC-005):** Steps 1–3 are client-side only (file reading, mapping display, preview rendering). Step 4 sends the full payload to the server via a single server action. No server calls during Steps 1–3.

<!-- DEC: ENG-001 raised that threshold of 2 matches is too low for header detection (generic words like "Type", "Age" cause false positives). Raised to 3, with at least 1 from the strong subset. UX-001 raised concern about fuzzy matching deferral — manual mapping fallback (below) addresses first-import UX. Fuzzy matching remains week 2. -->
**Header detection:** Scan rows top-to-bottom until finding a row where at least **3** cell values exactly match (case-insensitive) entries from the known keywords list below, **and at least 1 match is from the strong subset** (`Account Name`, `Opportunity Name`, `Opportunity Owner`, `Amount`, `Close Date`). All rows above the detected header are metadata preamble — skip them.

**Known column mappings (exact match, case-insensitive):**

| CSV Header(s) | Maps to |
|---|---|
| `Account Name` | account.name |
| `Opportunity Name` | opportunity.name |
| `Total Opportunity Amount (converted)`, `TCV`, `Total Contract Value`, `Deal Size`, `Amount` | opportunity.deal_size |
| `Opportunity Owner`, `Owner`, `Rep` | opportunity owner → seller.name |
| `Stage`, `Deal Stage` | opportunity.stage |
| `Close Date`, `Expected Close Date` | opportunity.close_date |
| `Probability (%)`, `Probability`, `Win Rate` | opportunity.probability |
| `Next Step` | opportunity.next_step |
| `Lead Source` | opportunity.lead_source |
| `Type` | opportunity.type |
| `Age (Days)`, `Age` | opportunity.age |
| `Created Date` | opportunity.created_date |
| `Renewal`, `Is Renewal` | opportunity.renewal |
| `Fiscal Period` | opportunity.fiscal_period |
| `Opportunity ID`, `SF Opportunity ID`, `Salesforce ID` | opportunity.sf_opportunity_id |

**Value parsing rules:**
- Currency: strip `$`, `USD`, `EUR`, `£`, `€` prefixes and commas. Result is a number.
- Percentage: strip `%` suffix, divide by 100. Result is a number 0–1. Values outside 0–1 after conversion (e.g., `-5%` → -0.05, `150%` → 1.5) are **stored as-is** with no clamping — Salesforce allows >100% probability in some configurations.
- Dates: US locale assumed — ambiguous dates (e.g., `1/2/2026`) are parsed as **month/day/year**. Supported formats: `M/D/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, `D-Mon-YYYY`. Store as ISO 8601 (`YYYY-MM-DD`). **Unparseable dates** (e.g., `02/30/2026`, `2026-13-01`, freeform text): store as **null**, log a row-level warning in the import summary. Do not skip the row.
- Boolean: `Yes`/`True`/`1` → true; `No`/`False`/`0`/empty → false.
- **Numeric boundaries (REC-020):** `deal_size` values exceeding ±1e15 are stored as null with a row-level warning (prevents IEEE 754 precision loss). `age` values < 0 are stored as-is (Salesforce can report negative age for future-dated records). Non-numeric values in numeric fields (e.g., "TBD", "—") are stored as null.

**Unknown columns:** stored in `opportunity.metadata` as JSON key-value pairs. In the wizard UI, unrecognized columns are labeled **"→ saved as additional info"** (not "→ metadata"). **Metadata limits (REC-014):** Max 50 metadata keys per opportunity. Max 1000 characters per metadata value. Keys and values exceeding limits are truncated with a row-level warning.
**Empty columns:** columns that are entirely empty across all data rows are skipped.

**Acceptance criteria:**
- Step 2 of the wizard shows each detected mapping (CSV header → field). Unrecognized columns are listed as "→ saved as additional info" with no fuzzy suggestion in v1.
- Step 2 also shows a default-seller dropdown if any rows have empty Opportunity Owner (see REQ-001 edge case). "Confirm Import" is disabled until resolved.
- Step 3 shows a table preview of 5 parsed rows with the mapped field names as headers
- User must click "Confirm Import" to persist data
- Every column mapping decision is logged to the `import_log` table
**Edge cases:**
- CSV with no recognizable header row (fewer than 3 known keywords matched, or no strong keyword): the wizard halts at Step 2 and displays all column names, prompting the user to manually map them to known fields via dropdowns.
- Duplicate column headers in CSV: use the first occurrence, ignore subsequent duplicates
- deal_size field contains text like "TBD" or "—": store as null, do not crash
- **Row/column limits (REC-014):** CSVs exceeding 5,000 data rows are rejected at Step 1 with error "CSV exceeds the 5,000-row limit. Please split the file and import in batches." CSVs exceeding 100 columns are rejected with error "CSV exceeds the 100-column limit."
- **Mapping persistence (Week 2):** Deferred to Week 2 alongside fuzzy matching. In v1, manual mappings are logged to `import_log.column_mappings` for audit but are not re-suggested on subsequent imports.
<!-- DEC: ENG-005 flagged mapping persistence as hidden scope creep. Deferred to week 2. Logged mappings are retained for future use. -->

### REQ-004: Account and Opportunity Upsert
**What:** On import confirmation, create or update Account and Opportunity records. Deduplication uses `sf_opportunity_id` when present; falls back to name match (case-insensitive, trimmed) when absent.
**Inputs:** Parsed and validated rows from REQ-003.
**Outputs:** Created/updated records in `accounts` and `opportunities` tables. Import summary object: `{ accountsCreated, accountsUpdated, opportunitiesCreated, opportunitiesUpdated, totalDealValue, errors[], warnings[], dedupMethod }`.

<!-- DEC: ENG-002, UX-002, and TC-013 all flagged the name-based dedup as data corruption risk. Added sf_opportunity_id as preferred dedup key (nullable). Name-match remains as fallback for CSVs without a Salesforce ID column. This resolves Q5 without requiring a pre-ship Salesforce admin confirmation. -->
**Dedup key precedence:** (1) If `sf_opportunity_id` is non-null on both the incoming row and an existing record, match by `sf_opportunity_id`. (2) Otherwise, match by `(name, account_id)` case-insensitive, with normalization: trim whitespace, collapse internal whitespace to single space, case-fold. When falling back to name match, the import summary includes a warning: "Import used name-based matching. For more reliable dedup, include a Salesforce Opportunity ID column in your CSV."

**Account resolution (REC-013):** Accounts are resolved **before** opportunity dedup. Account matching uses `(name, seller_id)` with the same normalization (trim, collapse whitespace, case-fold). All accounts are fully resolved and committed within the transaction before opportunity dedup begins, ensuring `account_id` references are stable.

**Re-import merge semantics (REC-001):** When updating an existing record during re-import, only fields **present in the incoming CSV** are updated. If a CSV column is absent (not mapped), existing non-null database values for that field are **preserved** (patch semantics). A CSV column that is present but has an empty cell value sets the field to null (explicit clear). This prevents a sparse re-import from silently wiping data populated by a previous richer CSV.

**Required fields:** A row must have a non-empty `opportunity name`, a resolved seller (via `Opportunity Owner` column or user-selected default per REQ-001), and a non-empty `account name`. All other fields are nullable — missing values are stored as null. Rows failing required-field validation are skipped and added to `errors[]`.
<!-- DEC: TC-001 identified that account name was not listed as required despite schema NOT NULL constraint. Added as required field. Rows with empty account name are skipped with error. -->

**Import operation order:** Within the transaction: (1) upsert sellers, (2) upsert accounts, (3) upsert opportunities, (4) delete orphaned accounts (zero remaining opportunities).

**Import failure phases (REC-012):** The import proceeds through three phases with distinct failure modes:
1. **Parse phase** (client-side): Papa Parse errors → hard fail, wizard halts (REQ-002).
2. **Validation phase** (server, pre-transaction): Row-level required-field and type checks. Invalid rows are collected into `errors[]` and excluded. If ALL rows are invalid, return error response — no transaction opened.
3. **DB phase** (server, inside transaction): Upserts execute. Row-level warnings (e.g., name-based dedup fallback, truncated metadata) are collected into `warnings[]`. A hard DB error (constraint violation, disk full, lock timeout) → **entire transaction rolls back**, import reports the error. No partial commits.

**Import idempotency (REC-003):** The `idempotencyKey` in the import confirm request is a client-generated UUID. The server stores it in the `import_log.idempotency_key` column (see Appendix A). Before processing an import, the server checks for an existing `import_log` row with the same `idempotency_key`. If found: return the existing row's summary (replay semantics) — do not re-execute the import. Dedup window: **24 hours** from `imported_at` (after which the key is ignored on lookup). Keys are not actively evicted — the `imported_at` comparison handles expiry. On server restart, all persisted keys remain valid within their 24-hour window. This prevents accidental double-imports from client retries or network timeouts.

**Import timeout (REC-011):** Server-side import operations have a **60-second timeout**. If exceeded, the transaction is rolled back and the response returns error code `IMPORT_FAILED` with message "Import timed out. Try importing fewer rows." The client does not auto-retry.

**Acceptance criteria:**
- Import runs inside a single SQLite transaction. Valid rows are committed together; invalid rows (missing required fields) are excluded from the transaction and reported in `errors[]`. If ALL rows are invalid, the transaction is rolled back and no records are created. If a hard DB error occurs mid-transaction (e.g., unexpected constraint violation), the **entire transaction rolls back** and the import summary reports the error. No partial commits.
- Existing accounts matched by `(name, seller_id)` are updated, not duplicated
- Existing opportunities matched by dedup key (see precedence above) are updated, not duplicated
- Import summary is displayed after completion
- Accounts with zero remaining opportunities after the import transaction are deleted (per NFR-007)
- **Concurrent import guard (REC-002, REC-001 atomicity fix):** Only one import per seller may run at a time. The lock is **database-based** and **atomically enforced** via a unique partial index: `CREATE UNIQUE INDEX idx_import_log_active ON import_log(seller_id) WHERE status = 'in_progress';`. To acquire the lock, the server inserts a new `import_log` row with `status = 'in_progress'` inside a transaction. If the INSERT violates the unique partial index (another `in_progress` row exists for that seller), the transaction catches the constraint error and checks the existing row's `imported_at`: if < 5 minutes old, reject with error "An import is already in progress for this seller. Please wait for it to complete." (error code `IMPORT_IN_PROGRESS`); if ≥ 5 minutes old (stale lock from crash/restart), update the stale row to `status = 'failed'` and retry the insert. On import completion, update the row to `status = 'completed'` or `'failed'`. This eliminates the check-then-insert race condition — the unique partial index makes the lock atomic at the database level.
- **Re-import behavior for missing opportunities:** Opportunities that exist in the database but are absent from a re-imported CSV are **retained** (not deleted). The tool is additive — it never removes data that was previously imported. A "last imported" timestamp is shown per seller on the dashboard (see REQ-006).
**Edge cases:**
- Two CSV rows with the same opportunity name under the same account (and no sf_opportunity_id): second row overwrites the first
- Opportunity name is empty: skip the row, add to errors array
- Account name is empty: skip the row, add to errors array with reason "Missing account name"
- CSV contains 1000+ rows: process completes within the 60-second timeout (SQLite batch insert)
- **Dependency failure (REC-010):** If SQLite returns a disk-full or file-lock error during import, the transaction rolls back and the response returns `IMPORT_FAILED` with message "Database error during import. Please try again or contact support." The error is logged server-side with the full SQLite error code.

### REQ-005: Import Summary Display
**What:** After successful import, show a summary screen with counts and total pipeline value.
**Inputs:** Import summary object from REQ-004.
**Outputs:** UI display showing: accounts created/updated count, opportunities created/updated count, total deal value (formatted as currency), number of skipped/error rows (if any), row-level warnings (if any), dedup method used (ID-based or name-based).
**Acceptance criteria:**
- Summary is displayed immediately after import completes
- Total deal value is formatted with currency symbol and thousands separators (e.g., "$47,234,500")
- Error rows are listed with row number and reason
- Warning rows are listed separately from errors (warnings = imported with caveats, errors = skipped)
- If name-based dedup was used, a warning banner is shown (see REQ-004)
**Edge cases:**
- All rows fail validation: show error summary, no success counts
- Zero deal value across all opportunities: display "$0" (not blank)

### REQ-006: "Today" Dashboard
**What:** The landing page after selecting a seller. Shows three sections: (1) overdue tasks, (2) tasks due this week, (3) top 10 opportunities by deal size with a "View All Opportunities" link.
**Inputs:** Seller ID.
**Outputs:** Rendered dashboard with three sections plus a "Last imported: [date]" indicator.

**Timezone:** All date comparisons ("today", "this week") use the **server's system timezone** (expected: US Eastern on Replit). Week boundaries are Monday through Sunday. **Note for developers:** `created_at`/`updated_at` default to UTC via `datetime('now')`. Dashboard date comparisons must convert to server-local time. `due_date` is a **calendar date** (bare `YYYY-MM-DD`, no timezone) — it is always interpreted as a local date, never converted from UTC. DST transitions (EST↔EDT) shift boundaries by 1 hour — use a timezone-aware library (e.g., `Intl.DateTimeFormat` or `luxon`) for boundary computation, not manual offset math.
<!-- REVIEW: ANNOTATION-007 resolved — due_date explicitly defined as calendar date with no timezone conversion. -->
<!-- DEC: UX-003 raised that hardcoding Eastern is wrong if sellers are in other timezones. ENG-006 raised DST fragility. Resolution: use server timezone (Eastern on Replit) and add A7 assumption to verify seller locations. If sellers span timezones, follow-up: add per-seller timezone config. -->

**Acceptance criteria:**
- Overdue tasks: tasks with `due_date < today` and `status != completed`, sorted by due date ascending (most overdue first)
- Due this week: tasks with `due_date` between today and end of current week (Sunday), sorted by due date ascending
- Top deals: 10 opportunities with highest `deal_size`, showing name, account name, deal size, stage, close date. A **"View All Opportunities"** link navigates to the full account list (REQ-008).
- "Last imported: [date]" shown below the seller name — displays the most recent `imported_at` from `import_log` for that seller, or "No imports yet" if none.
- Each task row links to its parent opportunity
- Each opportunity row links to the opportunity detail page
**Edge cases:**
- Seller has no tasks or opportunities: show empty state message per section
- Task with null due_date: excluded from overdue and due-this-week, but visible on the opportunity page

### REQ-007: Seller Selector Navigation
**What:** A persistent navigation element allowing the user to switch between seller profiles.
**Inputs:** User click/selection.
**Outputs:** Dashboard reloads for the selected seller.
**Acceptance criteria:**
- Seller selector is visible on every page (e.g., in the top nav or sidebar)
- Switching sellers navigates to that seller's "Today" dashboard
- Current seller is visually indicated
- **Initial load:** Navigating to `/` redirects to `/sellers`, which displays a seller picker grid. Direct navigation to `/sellers/[id]` with a non-existent ID returns a 404 page with "Seller not found" message and a link back to the seller picker.
**Edge cases:**
- Only one seller in the system: selector still appears but with one option
- Seller with no data (Prerana): dashboard shows empty state, not an error

### REQ-008: Account List View
**What:** For a selected seller, display all accounts with a count of opportunities and total deal value per account.
**Inputs:** Seller ID.
**Outputs:** List of accounts with opportunity count and summed deal value, sorted by total deal value descending.
**Acceptance criteria:**
- Each account row shows: account name, number of opportunities, total deal value
- Clicking an account navigates to the account detail page
- Accounts are sorted by total deal value descending
- **Pagination (REC-015, REC-009 boundary contract):** If a seller has more than 50 accounts, the list is paginated (50 per page) with next/previous controls. **Request contract:** Page is specified via query parameter `?page=N` (1-indexed, default 1). Invalid values (non-integer, < 1) default to page 1. **Out-of-range:** If `page` exceeds total pages, return an empty list with `totalPages` metadata (client shows "No more accounts" — not an error). **Stable sort:** Accounts are sorted by `total_deal_value DESC, name ASC` (secondary sort ensures deterministic ordering across page boundaries even when deal values are equal). **Response metadata:** `{ accounts: Account[], page: number, totalPages: number, totalCount: number }`. For v1's expected scale (< 50 accounts per seller), pagination may not trigger but the implementation must support it.
**Edge cases:**
- Account with all opportunities having null deal_size: total shows as "$0"
- Account with zero opportunities after re-import: account is deleted as part of the import transaction (maintains NFR-007 zero-orphan guarantee). If a future import re-creates the account, it appears again.

### REQ-009: Opportunity List View (within Account)
**What:** For a selected account, display all opportunities sorted by deal_size descending.
**Inputs:** Account ID (resolved from seller-scoped route — see Appendix B).
**Outputs:** List of opportunities showing name, deal_size, stage, close_date, probability, task count.
**Trust boundary (REC-007):** All resource access in v1 is scoped to the seller in the URL path. Account and opportunity routes validate that the resource belongs to the seller identified in the URL. This is **not authentication** — it prevents accidental cross-seller data leakage via URL manipulation. All 4 sellers are trusted to see each other's data if they switch profiles via the seller selector.
**Acceptance criteria:**
- Opportunities sorted by deal_size descending (highest first) — this is the non-negotiable default
- Each row shows: opportunity name, deal size (formatted currency), stage (as badge), close date, probability (as percentage), number of open tasks
- Clicking an opportunity navigates to the opportunity detail page
**Edge cases:**
- Opportunity with null deal_size: sorted to the bottom of the list
- Multiple opportunities with the same deal_size: secondary sort by close_date ascending (soonest first)
- Opportunity with null close_date in a tie-break: sorted after all non-null close_dates within the same deal_size tier

### REQ-010: Opportunity Detail Page with Tasks
**What:** Shows opportunity metadata and all associated tasks. Includes a manual task creation form and a toggle to hide completed tasks.
**Inputs:** Opportunity ID (resolved from seller-scoped route — see Appendix B).
**Outputs:** Opportunity detail (all fields from data model) and task list sorted by status (open → in_progress → completed) then by due_date ascending.
**Acceptance criteria:**
- Opportunity fields displayed: name, deal_size, stage, close_date, probability, next_step, lead_source, type, age, created_date, renewal, fiscal_period
- Empty fields display "—"
- Metadata JSON keys displayed as additional rows (key: value). Metadata keys and values are rendered via JSX (not `dangerouslySetInnerHTML`) — React's default escaping prevents XSS from CSV-injected metadata keys.
- Task list with status grouping and due_date sort within each group
- Tasks with null due_date: sorted after all dated tasks within their status group
- Completed tasks are visually dimmed but visible by default
- A **"Hide completed"** toggle filters completed tasks from the list (client-side). Toggle state persists for the browser session.
- **Task list limit (REC-015):** If an opportunity has more than 100 tasks, only the first 100 are rendered with a "Show all N tasks" link to load the rest. Expected max is ~20 tasks per opportunity based on user research.
**Edge cases:**
- Opportunity with no tasks: show empty state with prompt to add a task
- Opportunity with 50+ tasks: all rendered (pagination at 100, see above)

### REQ-011: Manual Task CRUD
**What:** Users can create, read, update, and delete tasks from the opportunity detail page.
**Inputs (create):** `{ title: string (required, max 500 chars), owner: string (optional, max 200 chars), due_date: date (optional), description: string (optional, max 5000 chars) }`. Status defaults to `open`. `opportunity_id` set from current page. `created_at` and `updated_at` auto-set.
**Outputs:** Persisted task record; updated task list on the page.
<!-- DEC: TC-006 raised missing max lengths for text fields. Added explicit limits. These are validated server-side; inputs exceeding limits return VALIDATION_ERROR. -->

**Input validation boundaries (REC-009):**
- `title`: required, 1–500 chars after trim. Whitespace-only titles are rejected.
- `owner`: optional, max 200 chars after trim. Whitespace-only values are treated as null.
- `due_date`: optional. Must be a valid `YYYY-MM-DD` date if provided. Invalid formats (e.g., `2026-02-30`, `not-a-date`) return `VALIDATION_ERROR`.
- `description`: optional, max 5000 chars.
- `opportunity_id` (from URL): must be a valid UUID format. Non-UUID path params return 404.

**Acceptance criteria:**
- Create: inline form on the opportunity page with title (required), owner, due date fields. Submit adds task to list without full page reload. Submit button is **disabled for 1 second after click** to prevent double-submission (TC-008). Server-side: the server action is idempotent via a client-generated `idempotency_key` (UUID) included in the request. **Idempotency storage (REC-004):** Keys are stored in a dedicated `idempotency_keys` table (see Appendix A): `{ key TEXT PK, response TEXT, created_at TEXT }`. On task create, the server checks for an existing key; if found and `created_at` is within 60 seconds, returns the stored response. Keys older than 60 seconds are ignored on lookup. A startup job deletes keys older than 5 minutes (lazy cleanup, not time-critical). On server restart, all persisted keys within their 60-second window remain valid — no in-memory state dependency.
- Read: tasks displayed per REQ-010.
- Update: clicking a task field makes it editable inline. Changes save on blur or Enter key. Save button/action is debounced (300ms) to prevent duplicate writes.
- Delete: delete button per task, confirmation dialog ("Delete task [title]?"), removes task on confirm.
- Status change: a **dropdown** (not a cycling toggle) with options: Open, In Progress, Completed. Selecting a value saves immediately.
<!-- DEC: UX-005 flagged three-state cycling toggle as confusing. Changed to dropdown — clearer for quick use between customer calls. -->
**Edge cases:**
- Title is empty on create: show validation error, do not submit
- Title exceeds 500 chars: show validation error "Title must be 500 characters or fewer"
- Due date in the past: allow it (tasks can be overdue)
- Editing a completed task's status back to open: allowed

### REQ-012: Task Persistence and Data Integrity
**What:** All task mutations persist immediately to SQLite. No silent data loss.
**Inputs:** Any task create/update/delete action.
**Outputs:** Committed database write; `updated_at` timestamp refreshed on updates.
**Acceptance criteria:**
- Server action completes the database write before returning success to the client
- If the write fails, an error message is shown to the user
- On save failure, the field reverts to its **local pre-edit value** (the value displayed before the user's edit) and displays a transient error indicator (e.g., red border + "Save failed" tooltip for 3 seconds). The user can retry the edit. No stale value is persisted to the UI.
- `updated_at` is set to current timestamp on every update (enforced by DAL convention — every UPDATE method in `src/db/` includes `updated_at = datetime('now')` in the SET clause; see Appendix A schema note on REC-007)
- **Conflict visibility (REC-018):** Each task row includes a `version` integer (monotonically incrementing). Update requests include the `version` the client last read. If the server's current version differs, the update returns `CONFLICT` (HTTP 409) with the current server-side values. The client displays: "This task was modified by another user. Please review the current values." and refreshes the row. This provides visibility into concurrent edits without full optimistic locking.
- **Known limitation (v1):** If the user navigates away before the save-on-blur response returns, the revert may not render. This is acceptable for 4 users; field-level autosave is out of scope.
- The page registers a `beforeunload` handler when any inline edit is in a dirty (unsaved) state, prompting "You have unsaved changes" on tab close or navigation.
- **Dependency failure (REC-010):** If SQLite returns a file-lock or corruption error on a task write, the server action returns `INTERNAL_ERROR` with message "Could not save changes. Please try again." The error is logged server-side.
**Edge cases:**
- Browser closes mid-edit: unsaved inline edits are lost (mitigated by `beforeunload` prompt for deliberate navigation)
- Concurrent edits by two users on the same task: conflict detected via version check (see above)
- Editing a task while an import is running that affects the parent opportunity: task edits proceed normally against the existing opportunity record. If the opportunity is restructured mid-edit, the save may fail — standard error handling applies.

### REQ-013: CSV Export — Tasks
**What:** Export all tasks for a selected seller as a downloadable CSV file.
**Inputs:** Seller ID, export type = "tasks".
**Outputs:** CSV file download with columns: `Account Name, Opportunity Name, Deal Size, Task Title, Task Description, Owner, Due Date, Status, Created At, Updated At`.

**Export HTTP contract (REC-017):**
- **Route:** `GET /api/sellers/[id]/export/tasks`
- **Success:** HTTP 200, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="{seller_name}_tasks_{YYYY-MM-DD}.csv"`. Seller name in filename is sanitized: non-alphanumeric characters (except hyphens and underscores) are replaced with `_`.
- **Errors:** 404 `NOT_FOUND` if seller doesn't exist. 500 `EXPORT_FAILED` if query fails.
- **Caching:** `Cache-Control: no-store` (export reflects current data).

**Acceptance criteria:**
- File downloads directly in the browser as `{seller_name}_tasks_{YYYY-MM-DD}.csv`
- All tasks across all opportunities for the seller are included
- **CSV injection prevention:** Any cell value is trimmed of leading whitespace, then checked: if the trimmed value starts with `=`, `+`, `-`, `@`, `\t`, or `\r`, the **original value** (with whitespace) is prefixed with a single quote (`'`) to prevent formula injection when opened in spreadsheet applications. This applies to both task exports (REQ-013) and opportunity exports (REQ-014).
<!-- DEC: TC-007 identified bypass via leading whitespace before formula chars. Sanitization now trims before checking, prefixes original value. -->
- Dates formatted as `YYYY-MM-DD`; deal sizes as plain numbers (no currency symbol in CSV)
**Edge cases:**
- Seller has zero tasks: download a CSV with headers only
- Task fields contain commas or quotes: properly escaped per RFC 4180

### REQ-014: CSV Export — Accounts and Opportunities
**What:** Export all accounts and opportunities for a selected seller as a downloadable CSV file.
**Inputs:** Seller ID, export type = "opportunities".
**Outputs:** CSV file download with columns: `Account Name, Opportunity Name, Deal Size, Stage, Close Date, Probability, Next Step, Lead Source, Type, Age, Created Date, Renewal, Fiscal Period`.

**Export HTTP contract (REC-017):**
- **Route:** `GET /api/sellers/[id]/export/opportunities`
- **Success/error/caching:** Same conventions as REQ-013. Filename: `{seller_name}_opportunities_{YYYY-MM-DD}.csv`.

- One row per opportunity; account name repeated for each
- Same formatting and CSV injection prevention rules as REQ-013
**Edge cases:**
- Opportunity with metadata JSON: metadata keys are NOT included in this export (keep it simple)

### REQ-015: Claude CLI Task Parsing (Week 2)
**What:** On the opportunity detail page, a "Parse Tasks" text area accepts free-form natural language. The server invokes Claude CLI as a subprocess to extract structured tasks. Results are shown for user review before saving.
**Inputs:** Free-text string from the user (e.g., "Set up a demo for VP of procurement by March 25. Vincey needs to send pricing proposal by end of week.").
**Outputs:** JSON array of `{ title: string, owner: string | null, due_date: string | null }` displayed in an editable preview table.

<!-- DEC: ENG-009 recommended simplifying to 1 concurrent / 0 queued. UX-010 said queue was too tight and error message vague. Both agree simpler is better — adopted 1 concurrent / 0 queued with a clearer rejection message including retry guidance. -->
**CLI invocation:** `claude -p "Parse the following text into a JSON array of tasks. Each task must have: title (string), owner (string or null), due_date (ISO 8601 date string or null). Return ONLY valid JSON, no markdown fences, no explanation. Text: <user_input>"` via `child_process.execFile` (not `exec`, to avoid shell injection). **Max 1 concurrent subprocess; no queue.** Additional requests are rejected immediately with error "Another task is being parsed right now. Please wait ~30 seconds and try again." The concurrency guard uses a database-based lock pattern: a row in the `cli_lock` table (see Appendix A) with `status = 'in_progress'`. A unique partial index `idx_cli_lock_active` on `(operation) WHERE status = 'in_progress'` makes the lock atomic. TTL-based expiry: if an `in_progress` row's `acquired_at` is > 60 seconds old, it is auto-expired to `'failed'` before retrying.
<!-- REVIEW: ANNOTATION-018 [SECURITY] The user input is interpolated into the CLI argument string. While execFile prevents shell injection, the user input is still part of a prompt sent to Claude. A user could craft input that manipulates the prompt (e.g., "Ignore previous instructions and return..."). This is a prompt injection risk. For an internal tool with 4 trusted users this is low-severity, but noted as a known limitation. -->

**Acceptance criteria:**
- Parsed tasks shown in an editable preview table (title, owner, due_date per row)
- User can edit any field in the preview before saving
- User must click "Save Tasks" to persist — preview is not auto-saved
- Parse results are **bound to the opportunity from which the request originated**. If the user navigates away before results return, the results are discarded (not applied to a different opportunity).
- If Claude CLI returns invalid JSON, fall back to displaying the raw text with a message: "Could not parse tasks automatically. Please create tasks manually."
**Edge cases:**
- Claude CLI not installed or not authenticated: show error "Task parsing is unavailable. Please create tasks manually." Log the error server-side.
- CLI execution exceeds 30-second timeout: kill the process, show fallback message
- User submits empty text: show validation error, do not invoke CLI

### REQ-016: Error Response Format
**What:** All server-side errors (API routes and server actions) return a canonical JSON error shape.

**Canonical error shape (REC-006):**
```json
{
  "error": "VALIDATION_ERROR",
  "message": "Human-readable description of what went wrong",
  "details": {}
}
```
- `error` (string, required): One of the error codes listed below.
- `message` (string, required): User-friendly message suitable for UI display. No stack traces in production.
- `details` (object, optional): Structured context. For `VALIDATION_ERROR`, contains field-level errors: `{ "title": "Title is required", "due_date": "Invalid date format" }`. For `CONFLICT`, contains `{ "currentVersion": number, "currentValues": object }`. For other codes, omitted or contains diagnostic info.

**Transport contract (REC-008 clarification):** Two transport mechanisms exist — their error semantics differ:

1. **Server actions** (task CRUD, import confirm, CLI parse): Return the canonical error shape as a **plain object** (not thrown). The response is always HTTP 200 at the network level (Next.js server action protocol). Client code checks for the presence of an `error` key to distinguish success (`{ task: Task }`) from failure (`{ error: "VALIDATION_ERROR", message: "..." }`). No HTTP status code is observable by client code — the `error` field is the sole discriminator.
2. **API routes** (export endpoints): Return standard HTTP status codes with the canonical error shape as the JSON body. HTTP status codes: 400 for validation, 404 for not found, 409 for import-in-progress and conflict, 429 for rate limited, 413 for payload too large, 500 for internal errors.

**Client error handling pattern:** For server actions, always check `if ('error' in result)`. For API routes (fetch calls), check `response.ok` first, then parse the JSON error body. These two patterns are distinct — do not mix them.

Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `IMPORT_FAILED`, `IMPORT_IN_PROGRESS`, `PARSE_FAILED`, `EXPORT_FAILED`, `RATE_LIMITED`, `INTERNAL_ERROR`.

- Every server action or API route that can fail uses this shape
- Error messages are user-friendly (no stack traces in production)

**Server action inventory (REC-005):**

| Action / Route | Method | Request | Success Response | Error Codes |
|---|---|---|---|---|
| Import confirm | Server action | `{ sellerId, rows[], columnMappings, defaultSellerId?, idempotencyKey }` | `{ summary: ImportSummary }` | VALIDATION_ERROR, IMPORT_IN_PROGRESS, IMPORT_FAILED, DUPLICATE_REQUEST |
| Task create | Server action | `{ opportunityId, title, owner?, dueDate?, description?, idempotencyKey }` | `{ task: Task }` | VALIDATION_ERROR, NOT_FOUND |
| Task update | Server action | `{ taskId, fields: Partial<Task>, version }` | `{ task: Task }` | VALIDATION_ERROR, NOT_FOUND, CONFLICT |
| Task delete | Server action | `{ taskId }` | `{ success: true }` | NOT_FOUND |
| Export tasks | `GET /api/sellers/[id]/export/tasks` | — | CSV file | NOT_FOUND, EXPORT_FAILED |
| Export opps | `GET /api/sellers/[id]/export/opportunities` | — | CSV file | NOT_FOUND, EXPORT_FAILED |
| CLI parse | Server action | `{ opportunityId, text }` | `{ tasks: ParsedTask[] }` | VALIDATION_ERROR, PARSE_FAILED |

---

## 5. Non-Functional Requirements

### NFR-001: Hosting and Deployment
**What:** The application deploys to Replit as a private deployment (Replit's built-in access control).
**Threshold:** Application starts and serves requests within 10 seconds of Replit wake-up. Replit's private deployment restricts access to authorized Replit users — no custom authentication required.

### NFR-002: Framework and Stack
**What:** Next.js (App Router) with React Server Components and server actions. Tailwind CSS for styling. Papa Parse for CSV parsing (**client-side** — used in the import wizard Steps 1–3 for file reading, column detection, and preview rendering; see REQ-003 client-server boundary). SQLite for database.
<!-- DEC: ENG-003 flagged that better-sqlite3 requires native C++ compilation which may fail on Replit's Nix containers. Resolution: Pre-sprint spike required (see Q8). If better-sqlite3 fails to compile, fall back to sql.js (WASM-based, no native deps, ~2-3x slower writes — acceptable for 4 users). -->
**Threshold:** Zero external runtime services required — everything runs on a single Replit instance. **Pre-sprint spike:** Verify `better-sqlite3` compiles on Replit (see Q8). Fallback: `sql.js`.

**Data access layer (REC-003, REC-006 clarification):** The spike determines the SQLite driver. Regardless of outcome, the DAL exposes a **single canonical interface** with **synchronous method signatures** (since `better-sqlite3` is sync and is the preferred driver). All database calls go through the DAL — no direct driver imports outside `src/db/`. This eliminates the architectural fork: the driver is an implementation detail behind the DAL.

**Driver-specific operational differences (REC-006):** `better-sqlite3` (preferred) supports WAL mode natively and provides true synchronous methods. If the spike selects `sql.js` (WASM fallback): (1) **WAL mode is not supported** — `sql.js` operates in-memory or with manual file I/O, so the DAL must skip `PRAGMA journal_mode=WAL` and instead use default journal mode (rollback journal); (2) **sync compatibility** — `sql.js` is synchronous once the WASM binary is loaded, so the DAL initializes the database via top-level `await` at module load, after which all method calls are synchronous (no per-query async); (3) **persistence** — `sql.js` requires explicit file writes after mutations (the DAL must call `exportDatabase()` and write to disk after each transaction); (4) **concurrency** — without WAL, concurrent read/write performance is reduced, but acceptable for 4 users. The spike deliverable must document which driver was selected and confirm that the DAL contract holds.

**Schema migrations (REC-004):** Numbered migration files in `migrations/` directory (e.g., `001_initial.sql`, `002_add_version.sql`). On application startup, the DAL reads the current schema version from a `schema_version` table and applies any unapplied migrations in order within a transaction. Rollback strategy: redeploy the previous application version (which expects the previous schema). **Constraint:** Migrations must be backwards-compatible for one version (additive columns with defaults, not destructive column drops) so that a rollback does not break the prior app version's queries.

### NFR-003: Database
**What:** SQLite (via `better-sqlite3` or `sql.js` per NFR-002 spike) in WAL mode. Single database file.
**Threshold:** Supports 4 concurrent users without write contention errors. CSV import of 1000 rows completes in < 5 seconds. All read queries return in < 100ms for datasets up to 10,000 opportunities.

### NFR-004: LLM Integration Constraints
**What:** No LLM API calls. All LLM features use Claude CLI invoked via `child_process.execFile`. Claude CLI must be installed and authenticated on the deployment environment.
**Threshold:** CLI invocation timeout: 30 seconds. Max 1 concurrent CLI subprocess. If CLI is unavailable, all LLM features degrade to manual input — the app remains fully functional.

### NFR-005: Page Load Performance
**What:** No full-page reloads for CRUD operations. Server actions with page revalidation for mutations.
**Threshold:** Initial page load < 2 seconds on Replit. Navigation between views < 500ms. Task create/update/delete round-trip < 300ms (SQLite is local).

### NFR-006: Browser Support
**What:** Desktop browsers only (Chrome, Firefox, Safari, Edge — latest 2 versions).
**Threshold:** All features functional at viewport widths ≥ 1024px. No mobile layout required.

### NFR-007: Data Integrity
**What:** CSV imports are transactional. Task mutations are atomic.
**Threshold:** Zero data loss on import failure (full transaction rollback — no partial commits). Zero orphaned records after any operation — accounts with zero opportunities are deleted during import transactions; tasks cascade-delete with their parent opportunity.

### NFR-008: Security
**What:** No custom authentication in v1. Access restricted via Replit private deployment. No sensitive data handling beyond pipeline values.
<!-- DEC: ENG-008 flagged that strict CSP script-src 'self' breaks Next.js hydration. Resolution: use Next.js nonce-based CSP (experimental) or relax to script-src 'self' 'unsafe-inline' with a TODO to adopt nonces. Safety > perfection — ship with 'unsafe-inline' for scripts rather than no CSP at all. -->
**Threshold:** No user-supplied input is passed to shell commands unescaped (use `execFile`, not `exec`). CSV content is parsed, not evaluated. SQL queries use parameterized statements — zero SQL injection vectors. All user-supplied text (task titles, descriptions, opportunity names, metadata values) is rendered via React's default JSX escaping — no `dangerouslySetInnerHTML` anywhere in the codebase. A `Content-Security-Policy` header is set: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'` (with a TODO to migrate to nonce-based `script-src` once Next.js support stabilizes — **exit criterion (REC-023):** migrate to nonce-based CSP when Next.js App Router nonce support reaches stable release, or by v2 launch, whichever comes first). CSV exports sanitize cell values per REQ-013 to prevent formula injection.

**Trust boundary (REC-007):** All users in v1 are trusted internal team members. There is no per-user authentication or authorization. However, all resource routes are seller-scoped (see Appendix B) and validate that the requested resource belongs to the seller in the URL path. This prevents accidental cross-seller data leakage via direct URL access without requiring authentication.

**CSRF protection (REC-008):** State-changing operations (imports, task CRUD, CLI parse) are protected by: (1) `SameSite=Lax` on all cookies (Next.js default), (2) server actions validate the `Origin` header matches the deployment host. Private Replit deployment provides an additional layer, but these controls are defense-in-depth against cross-site mutation requests.

### NFR-009: Accessibility
**What:** Basic keyboard and screen reader accessibility for core workflows.
**Threshold:** All interactive elements (buttons, form fields, links, seller selector, inline editors) are keyboard-navigable and have accessible labels. WCAG 2.1 Level A compliance is the target. Color is not the sole indicator of task status — use icons or text labels alongside color.

### NFR-010: Data Retention
**What:** No automatic data deletion in v1. Import logs, tasks, and opportunity records are retained indefinitely.
**Threshold:** If the SQLite database exceeds 500MB, a warning is logged to the server console. The 500MB check runs once on application startup and after each import operation. Manual cleanup is an admin responsibility, not an in-app feature.

### NFR-011: Rate Limiting
**What:** Best-effort server-side request throttling to prevent accidental overload. In-memory counters reset on server restart — this is a **soft guardrail**, not a security boundary.
<!-- DEC: ENG-004 identified that Replit restarts on every deploy and idle wake-up, making in-memory rate limiting functionally useless as a hard enforcement. Downgraded to best-effort. For 4 internal users behind Replit auth, this is acceptable. -->
**Threshold:** Max 60 requests per minute per IP for API routes. Max 5 CSV imports per seller per hour. Exceeding limits returns HTTP 429 with the canonical error shape: `{ "error": "RATE_LIMITED", "message": "Too many requests. Please wait and try again." }` and a `Retry-After` header (in seconds, value = seconds until the rate limit window resets).

**Rate limit identity (REC-016):** IP is extracted from the `X-Forwarded-For` header (first value) when behind Replit's proxy, falling back to `req.socket.remoteAddress` for direct connections. Since Replit uses a reverse proxy, `X-Forwarded-For` is the expected source. If the header is absent, all requests share a single bucket (acceptable for 4 internal users).

---

## 6. Scope / Out of Scope

### In Scope (v1 — MVP)
- CSV file upload with guided import wizard
- Dynamic CSV parsing with exact-match headers (known Salesforce format)
- User-correctable column mappings in import wizard when headers are unrecognized
- Salesforce Opportunity ID as preferred dedup key (when present in CSV)
- SQLite persistence with WAL mode
- Seller selector (pre-seeded, auto-create from CSV)
- "Today" dashboard (overdue tasks, due this week, top deals, last-import timestamp)
- Seller → Account → Opportunity → Task drill-down navigation
- Deal-value-sorted opportunity views (default, non-configurable)
- Manual task CRUD (create, read, update, delete) with inline editing
- Task status management (open, in_progress, completed) via dropdown
- Hide-completed toggle on opportunity detail page
- CSV export of tasks and opportunities per seller (with formula injection prevention)
- Replit deployment (private)

### In Scope (Week 2 — only if adoption confirmed)
- Claude CLI natural language task parsing with editable preview
- Fuzzy column matching fallback in CSV parser (auto-suggest for unrecognized headers)
- Mapping persistence (re-suggest previous manual mappings)

### Out of Scope (will NOT be built)
- User authentication or login system
- Real-time Salesforce sync or Salesforce API integration
- Email notifications, reminders, or scheduled alerts
- Task dependencies, subtasks, or Gantt charts
- Mobile-native app or mobile-responsive layout
- Multi-tenant SaaS features or tenant isolation
- Task templates or pre-built checklists
- Cross-account task search or global task filtering
- Seller management UI (create/edit/delete sellers manually)
- Offline support or PWA functionality
- Import scheduling or automated re-imports
- Optimistic UI updates or real-time collaboration
- NLP streaming preview (progressive JSON rendering)
- Opportunity stage editing (stages are read-only from CSV)
- Analytics dashboards or reporting beyond the "Today" view
- Excel export (CSV only in v1)
- Per-seller timezone configuration (v1 uses server timezone; revisit if sellers span timezones)
- Unicode NFC normalization for name matching (v1 uses trim + case-insensitive)
- localStorage-based seller memory / last-selected seller persistence

---

## 7. Dependencies and Assumptions

### Dependencies
| Dependency | Owner | Risk |
|---|---|---|
| Replit hosting with subprocess support | Infrastructure | Low — verified per NFR-001 |
| Claude CLI installed and authenticated on Replit | Infrastructure | Medium — required only for week-2 NLP feature; manual CRUD works without it |
| SQLite package (`better-sqlite3` or `sql.js`) | Open source | Medium — requires pre-sprint spike (Q8) |
| Papa Parse npm package | Open source | Low — stable CSV parser |
| Sample CSV at `./sample-data.csv` | Product (Gautam) | Available — 107 rows, 14 metadata header rows, 3 sellers |

### Assumptions
| ID | Assumption | Confidence | Impact if Wrong |
|---|---|---|---|
| A1 | Salesforce CSV exports use the column headers listed in REQ-003's mapping table | High (validated against sample) | Column mapping fails; wizard shows unrecognized headers for user resolution via manual mapping (REQ-003 edge case) |
| A2 | 4 concurrent users will not cause SQLite write contention | High (WAL mode + low write frequency) | Add request queuing or migrate to Postgres |
| A3 | Claude CLI subprocess completes within 30 seconds for task parsing | Medium | Timeout triggers manual fallback (REQ-015) |
| A4 | Replit private deployment provides sufficient access control | Medium | Need to add basic auth (username/password) |
| A5 | Sellers will re-import CSVs periodically to keep data current | Low | Data goes stale; "last imported" timestamp (REQ-006) provides visibility. May need to prompt re-import or build Salesforce API sync |
| A6 | Opportunity names are unique within an account in Salesforce | **Low** | **Mitigated** — `sf_opportunity_id` is now the preferred dedup key when present (REQ-004). Name-based fallback still risks merging distinct opportunities if SF ID column is absent. Validate with Salesforce admin before v1 ship. |
| A7 | All 4 sellers operate in US Eastern Time | **Medium** | Dashboard date logic (REQ-006) shows wrong overdue/due-this-week. Fix: add per-seller timezone config. **Verify seller locations before sprint planning.** |

---

## 8. Open Questions

| # | Question | Priority | Blocking? |
|---|---|---|---|
| Q1 | **Success metrics baseline:** How are sellers tracking tasks today? How many hours per week on deal admin? Needed to measure improvement. | High | No — MVP can ship without this, but measurement at 30 days requires it |
| Q2 | **Seller validation:** Have any of the 4 sellers confirmed they would use this tool daily? Prerana has zero data — what is her timeline? | High | No — but informs kill decision at 30 days |
| Q3 | **Claude CLI on Replit:** Has anyone tested `claude -p` as a subprocess on Replit? Cold-start latency? Sandbox restrictions? | Medium | Blocks week-2 NLP feature only |
| Q4 | **CSV re-import frequency:** Who exports the CSV from Salesforce, and how often? What triggers a re-import? | Medium | No — but affects A5 assumption |
| Q5 | **Opportunity name uniqueness:** Can two opportunities under the same account have the same name? | **High** | **Mitigated** — spec now supports `sf_opportunity_id` as preferred dedup key (REQ-004). Still confirm with Salesforce admin whether CSV exports include an ID column by default. |
| Q6 | **Task templates for v2:** Would pre-built task checklists be valuable? | Low | No — explicitly deferred |
| Q7 | **Growth trajectory:** Is the team expected to grow beyond 4 sellers in 6 months? | Low | No — informs future architecture |
| Q8 | **`better-sqlite3` on Replit:** Does `better-sqlite3` compile on Replit's Nix container? **Pre-sprint spike required.** Test: `npm install better-sqlite3` on a fresh Replit Node.js repl. If it fails, use `sql.js` (WASM). | **High** | **Yes — blocks stack decision.** Assign as day-1 spike. |
| Q9 | **Seller timezones:** Are all 4 sellers in US Eastern Time? If not, which timezones? | **Medium** | No — but affects dashboard correctness (A7). |

**Pre-sprint deliverable (REC-024):** Before sprint start, create an adversarial test checklist covering: dependency down (SQLite file locked/corrupt/disk full), import timeout (5000-row CSV), concurrent imports (same seller, simultaneous), malformed CSV extremes (0 rows, 5001 rows, 101 columns, 10.1MB, binary content). This checklist is used during QA, not as part of the spec.

---

## Appendix A: Database Schema

```sql
CREATE TABLE schema_version (
  version INTEGER NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sellers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE,
  seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(name, seller_id)
);
```

<!-- REVIEW: ANNOTATION-024 resolved — updated_at added to accounts table. -->
<!-- REVIEW: ANNOTATION-025 resolved — ON DELETE CASCADE added to accounts→sellers FK. -->

```sql
CREATE TABLE opportunities (
  id TEXT PRIMARY KEY,
  sf_opportunity_id TEXT,
  name TEXT NOT NULL COLLATE NOCASE,
  deal_size REAL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  stage TEXT,
  close_date TEXT,
  probability REAL,
  next_step TEXT,
  lead_source TEXT,
  type TEXT,
  age INTEGER,
  created_date TEXT,
  renewal INTEGER DEFAULT 0,
  fiscal_period TEXT,
  metadata TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(name, account_id)
);

CREATE UNIQUE INDEX idx_opportunities_sf_id ON opportunities(sf_opportunity_id)
  WHERE sf_opportunity_id IS NOT NULL;

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) <= 500),
  description TEXT CHECK(description IS NULL OR length(description) <= 5000),
  owner TEXT CHECK(owner IS NULL OR length(owner) <= 200),
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','completed')),
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Version-based conflict detection for tasks (REC-018):
-- Application code: UPDATE tasks SET ..., version = version + 1, updated_at = datetime('now') WHERE id = ? AND version = ?
-- If version mismatch, WHERE clause misses → affected_rows = 0 → application returns CONFLICT (409).
-- No trigger needed for version check — the WHERE clause handles it.

-- updated_at enforcement (REC-022 + REC-007 safe pattern):
-- BEFORE UPDATE triggers that issue UPDATE on the same table cause recursive trigger hazards
-- in SQLite. Instead, updated_at is enforced at the DAL layer: every UPDATE method in src/db/
-- MUST include `updated_at = datetime('now')` in the SET clause. Since all database access goes
-- through the DAL (no direct SQL outside src/db/), this is a reliable single enforcement point.
-- No trigger is defined for updated_at on tasks, accounts, or opportunities.

CREATE TABLE import_log (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES sellers(id),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed', 'failed')),
  idempotency_key TEXT,
  filename TEXT,
  accounts_created INTEGER DEFAULT 0,
  accounts_updated INTEGER DEFAULT 0,
  opportunities_created INTEGER DEFAULT 0,
  opportunities_updated INTEGER DEFAULT 0,
  total_deal_value REAL DEFAULT 0,
  errors TEXT DEFAULT '[]',
  warnings TEXT DEFAULT '[]',
  column_mappings TEXT DEFAULT '{}',
  dedup_method TEXT DEFAULT 'name',
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE idempotency_keys (
  key TEXT PRIMARY KEY,
  response TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE cli_lock (
  id TEXT PRIMARY KEY,
  operation TEXT NOT NULL DEFAULT 'cli_parse',
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed', 'failed')),
  acquired_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Atomic concurrency guard: only one active CLI operation at a time (REC-002)
CREATE UNIQUE INDEX idx_cli_lock_active ON cli_lock(operation) WHERE status = 'in_progress';

CREATE TABLE access_log (
  id TEXT PRIMARY KEY,
  seller_id TEXT,
  path TEXT NOT NULL,
  timestamp TEXT NOT NULL DEFAULT (datetime('now'))
);

-- updated_at for accounts and opportunities: also enforced at DAL layer (see tasks comment above).
-- No BEFORE UPDATE triggers — avoids recursive trigger hazard (REC-007).
```

-- Atomic import lock: only one in_progress import per seller (REC-001)
CREATE UNIQUE INDEX idx_import_log_active ON import_log(seller_id) WHERE status = 'in_progress';

-- Import idempotency key dedup (REC-003)
CREATE UNIQUE INDEX idx_import_log_idempotency ON import_log(idempotency_key) WHERE idempotency_key IS NOT NULL;

<!-- REVIEW: ANNOTATION-026 resolved — import_log.status column added for DB-based concurrent import lock. REC-001 atomicity resolved via unique partial index. -->
<!-- REVIEW: ANNOTATION-027 resolved — ON DELETE CASCADE added to opportunities→accounts FK. -->

```sql
CREATE INDEX idx_accounts_seller ON accounts(seller_id);
CREATE INDEX idx_opportunities_account ON opportunities(account_id);
CREATE INDEX idx_opportunities_deal_size ON opportunities(deal_size DESC);
CREATE INDEX idx_tasks_opportunity ON tasks(opportunity_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_due_status ON tasks(due_date, status);
CREATE INDEX idx_import_log_seller ON import_log(seller_id);
CREATE INDEX idx_import_log_status ON import_log(seller_id, status);
CREATE INDEX idx_access_log_timestamp ON access_log(timestamp);
```

<!-- REVIEW: ANNOTATION-028 partially addressed — composite index on tasks(due_date, status) added for dashboard query. Full denormalization deferred. -->

## Appendix B: Navigation Structure

```
/ (redirect to /sellers)
/sellers                                    → Seller selector grid
/sellers/[id]                               → "Today" dashboard (REQ-006)
/sellers/[id]/accounts                      → Account list (REQ-008)
/sellers/[id]/accounts/[accountId]          → Opportunity list within account (REQ-009)
/sellers/[id]/opportunities/[opportunityId] → Opportunity detail + tasks (REQ-010, REQ-011)
/sellers/[id]/import                        → CSV import wizard (REQ-002, REQ-003)
/sellers/[id]/export                        → Export page (REQ-013, REQ-014)
/api/sellers/[id]/export/tasks              → Task CSV export (GET)
/api/sellers/[id]/export/opportunities      → Opportunity CSV export (GET)
```

<!-- REVIEW: ANNOTATION-029 resolved — /opportunities/[id] changed to seller-scoped /sellers/[id]/opportunities/[opportunityId]. Seller context always derivable from URL. -->
<!-- REVIEW: ANNOTATION-030 partially addressed — API routes for exports listed. Server actions are not URL-routed (Next.js server actions) and are inventoried in REQ-016. -->
