# Plan — Milestone-Based Execution Plan

> Auto-generated: 2026-03-19T18:40:38.124Z

## Milestone 1 (Dependency Layer 0)

### TASK-AI-INTEGRATION-AND-API-001-canonical-error-shape: TASK-AI-INTEGRATION-AND-API-001-canonical-error-shape.md

**Acceptance Criteria:**

- Given error code `VALIDATION_ERROR`, when `createErrorResponse` is called, then output has `{ error: "VALIDATION_ERROR", message: "<provided>" }` and status maps to 400
- Given error code `NOT_FOUND`, when status is looked up, then HTTP 404 is returned
- Given error code `IMPORT_IN_PROGRESS`, when status is looked up, then HTTP 409 is returned
- Given error code `RATE_LIMITED`, when status is looked up, then HTTP 429 is returned
- Given error codes `IMPORT_FAILED`, `PARSE_FAILED`, `EXPORT_FAILED`, `INTERNAL_ERROR`, when status is looked up, then HTTP 500 is returned
- Given any `ApiResult<T>`, when `isApiError()` is called, then it correctly narrows the type

**Validation:**
```bash
npm test
npm run lint
```

### TASK-AI-INTEGRATION-AND-API-002-rate-limiting-middleware: TASK-AI-INTEGRATION-AND-API-002-rate-limiting-middleware.md

**Acceptance Criteria:**

- Given 60 requests from the same IP within 60 seconds, when the 61st request arrives, then HTTP 429 is returned with canonical error shape
- Given 60 seconds have elapsed since the first request, when a new request arrives, then the window resets and the request is allowed
- Given 5 CSV imports by seller "abc" within 1 hour, when the 6th import is attempted, then it is rejected with `RATE_LIMITED`
- Given the server restarts, when requests resume, then all rate limit counters are reset to zero (expected behavior per NFR-011)

**Validation:**
```bash
npm test
npm run lint
```

### TASK-AI-INTEGRATION-AND-API-003-security-headers-csp: TASK-AI-INTEGRATION-AND-API-003-security-headers-csp.md

**Acceptance Criteria:**

- Given any page load, when response headers are inspected, then `Content-Security-Policy` header is present with the specified directives
- Given any page load, when response headers are inspected, then `X-Content-Type-Options: nosniff` is present
- Given a CSV cell value starting with `=SUM(`, when `sanitizeCsvCell` is called, then output is `'=SUM(` (prefixed with single quote)
- Given a CSV cell value `"Normal text"`, when `sanitizeCsvCell` is called, then output is unchanged

**Validation:**
```bash
npm test
npm run lint
```

### TASK-AI-INTEGRATION-AND-API-004-claude-cli-service: TASK-AI-INTEGRATION-AND-API-004-claude-cli-service.md

**Acceptance Criteria:**

- Given valid free-text and idle service, when `parseTasks` is called, then `execFile` is invoked with `claude` binary and `-p` flag, and valid JSON output is parsed into `ParsedTask[]`
- Given CLI returns `[{"title":"Demo","owner":"Vincey","due_date":"2026-03-25"}]`, when parsed, then result is `{ success: true, tasks: [{title:"Demo", owner:"Vincey", due_date:"2026-03-25"}] }`
- Given CLI returns markdown-fenced JSON (`` ```json [...] ``` ``), when parsed, then the service strips fences before parsing
- Given the service is already processing a request, when a second request arrives, then it returns `{ success: false, error: 'BUSY' }` without invoking CLI
- Given CLI execution exceeds 30 seconds, when the timeout fires, then the child process is killed and result is `{ success: false, error: 'TIMEOUT' }`
- Given CLI returns non-JSON text, when parsed, then result is `{ success: false, error: 'INVALID_JSON', rawOutput: "<first 500 chars>" }`
- Given `claude` binary is not found (ENOENT), when invoked, then result is `{ success: false, error: 'CLI_UNAVAILABLE' }`

**Validation:**
```bash
npm test
npm run lint
```

### TASK-AI-INTEGRATION-AND-API-005-task-parsing-api-route: TASK-AI-INTEGRATION-AND-API-005-task-parsing-api-route.md

**Acceptance Criteria:**

- Given valid text and a valid opportunity ID, when the action is called, then it invokes the CLI service and returns `{ success: true, data: ParsedTask[] }`
- Given empty text (after trim), when the action is called, then it returns `VALIDATION_ERROR` without invoking the CLI
- Given an opportunity ID that doesn't exist in the database, when the action is called, then it returns `NOT_FOUND`
- Given the CLI service returns `{ success: false, error: 'BUSY' }`, when mapped, then the action returns `PARSE_FAILED` with the "wait ~30 seconds" message
- Given the rate limiter rejects the request, when checked, then the action returns `RATE_LIMITED` before invoking the CLI

**Validation:**
```bash
npm test
npm run lint
```

### TASK-AI-INTEGRATION-AND-API-006-task-parsing-preview-ui: TASK-AI-INTEGRATION-AND-API-006-task-parsing-preview-ui.md

**Acceptance Criteria:**

- Given the user types text and clicks "Parse Tasks", when the server action returns tasks, then an editable preview table is shown with one row per task
- Given the preview table is showing, when the user edits a title/owner/due_date field, then the local state updates (no server call)
- Given the user clicks "Save Tasks", when all tasks have non-empty titles, then each task is saved via the task creation action and the preview is cleared
- Given the user clicks "Save Tasks" but a title is empty, when validated, then an inline error appears on that row and no tasks are saved
- Given the server action returns a `PARSE_FAILED` error with raw output, when rendered, then the fallback state shows the raw text and manual creation guidance
- Given the server action returns `BUSY`, when rendered, then the error message says "Another task is being parsed right now. Please wait ~30 seconds and try again."
- Given the user navigates away from the opportunity page while a parse is in-flight, when results return, then they are discarded (not applied)
- Given the user submits empty text, when validated client-side, then the textarea shows a validation error and no server call is made

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine: TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine.md

**Acceptance Criteria:**

- Given a CSV with 14 metadata preamble rows and a header row matching 5+ known columns (including "Account Name"), when parsed, then `headerRowIndex` is 14 and `skippedPreambleRows` is 14
- Given a header row with only 2 known column matches (below threshold), when parsed, then `ParseResult.mappings` are all `status: 'unknown'` and the caller (wizard) is signaled to show manual mapping UI
- Given a header row with 3+ matches but 0 from the strong subset, when parsed, then header detection fails (same as <3 matches)
- Given `"$47,234,500"` in a deal_size column, when parsed, then value is `47234500` (number)
- Given `"85%"` in a probability column, when parsed, then value is `0.85` (number)
- Given `"150%"`, when parsed, then value is `1.5` (no clamping)
- Given `"1/2/2026"` in a date column, when parsed, then value is `"2026-01-02"` (US locale: month/day/year)
- Given `"02/30/2026"` (invalid date), when parsed, then value is `null` and a warning is added
- Given `"Yes"` in a boolean column, when parsed, then value is `true`
- Given an empty string in a boolean column, when parsed, then value is `false`
- Given a column that is entirely empty across all data rows, when parsed, then its mapping status is `'empty_skipped'`
- Given duplicate column headers `"Stage", "Stage"`, when parsed, then first is mapped, second has status `'duplicate_skipped'`
- Given `"TBD"` in a deal_size column, when parsed, then value is `null` (not a crash)

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation: TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation.md

**Acceptance Criteria:**

- Given a valid `.csv` file under 10MB, when uploaded, then HTTP 200 with `ParseResult`
- Given a `.xlsx` file, when uploaded, then HTTP 400 with "Only .csv files are accepted"
- Given a 15MB `.csv` file, when uploaded, then HTTP 413 with size limit message
- Given a 0-byte `.csv` file, when uploaded, then HTTP 400 with "The uploaded file is empty"
- Given a CSV with only a header row and no data rows, when uploaded, then HTTP 400 with "No data rows found"
- Given a malformed CSV (unclosed quotes), when uploaded, then HTTP 400 with parse error message and up to 3 Papa Parse errors listed
- Given a CSV with Windows line endings (CRLF), when uploaded, then parsed correctly (HTTP 200)

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-003-import-wizard-ui: TASK-CSV-IMPORT-EXPORT-003-import-wizard-ui.md

**Acceptance Criteria:**

- Given user drops a valid CSV, when file is uploaded successfully, then wizard advances to Step 2 showing column mappings
- Given all columns are auto-mapped and no empty owners exist, when user reviews Step 2, then "Next" button is enabled
- Given CSV has no recognizable header row, when Step 2 renders, then all columns show manual mapping dropdowns
- Given some rows have empty Opportunity Owner, when Step 2 renders, then default-seller dropdown appears and "Next" is disabled until selection is made
- Given user is on Step 3, when preview renders, then exactly 5 rows are shown with mapped headers
- Given user clicks "Confirm Import" on Step 4, when clicked, then a POST request is sent to the upsert API (TASK-004) with `ParseResult` + selected default seller (if any)
- Given file upload fails validation, when error returns, then wizard stays on Step 1 with error message displayed
- Given user is on any step, when they click a previous step indicator, then they can navigate back without losing state

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-004-account-opportunity-upsert: TASK-CSV-IMPORT-EXPORT-004-account-opportunity-upsert.md

**Acceptance Criteria:**

- Given 107 parsed rows with valid data, when import is confirmed, then all rows are committed in a single transaction and `ImportSummary` counts are accurate
- Given a row with `sf_opportunity_id` matching an existing opportunity, when upserted, then the existing record is updated (not duplicated)
- Given a row without `sf_opportunity_id` but matching `(name, account_id)` case-insensitive, when upserted, then the existing record is updated
- Given name-based dedup was used for any row, when summary is returned, then `warnings` includes the name-based matching warning
- Given a row with empty `opportunity name`, when processed, then the row is skipped and added to `errors[]` with reason "Missing opportunity name"
- Given a row with empty `account name`, when processed, then the row is skipped and added to `errors[]` with reason "Missing account name"
- Given ALL rows fail validation, when import runs, then transaction is rolled back and HTTP 400 is returned
- Given a second import request for the same seller while one is running, when received, then HTTP 409 is returned
- Given an account has zero opportunities after the import transaction, when transaction commits, then the account is deleted
- Given opportunities exist in DB but are absent from the re-imported CSV, when import completes, then those opportunities are retained (not deleted)
- Given two CSV rows with the same opportunity name under the same account (no sf_opportunity_id), when processed, then the second row overwrites the first

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-005-import-summary-display: TASK-CSV-IMPORT-EXPORT-005-import-summary-display.md

**Acceptance Criteria:**

- Given a successful import with 50 created opportunities and $1,234,567 total value, when summary renders, then all counts are correct and deal value shows as "$1,234,567"
- Given `totalDealValue` is 0, when summary renders, then deal value shows "$0" (not blank)
- Given `dedupMethod` is `'name_based'`, when summary renders, then amber warning banner is visible with the exact warning text from REQ-004
- Given 3 error rows, when summary renders, then all 3 are shown inline with row number and reason
- Given 15 error rows, when summary renders, then first 5 are shown with "Show 10 more" toggle
- Given ALL rows failed (import returned HTTP 400), when summary renders, then error banner is shown, stats are hidden, full error list is displayed
- Given user clicks "Import Another CSV", when clicked, then wizard resets to Step 1
- Given user clicks "Go to Dashboard", when clicked, then navigation goes to `/dashboard?seller={sellerId}`

**Validation:**
```bash
npm test
npm run lint
```

### TASK-CSV-IMPORT-EXPORT-006-csv-export: TASK-CSV-IMPORT-EXPORT-006-csv-export.md

**Acceptance Criteria:**

- Given a seller with 10 tasks across 3 opportunities, when task export is requested, then a CSV downloads with correct filename, 10 data rows + 1 header row, and all columns populated
- Given a seller with 5 opportunities, when opportunity export is requested, then a CSV downloads with correct filename, 5 data rows, and metadata keys are NOT included
- Given a cell value of `=SUM(A1:A10)`, when exported, then CSV contains `'=SUM(A1:A10)` (single-quote prefix)
- Given a cell value of `  =cmd|' /C calc'!A0` (leading whitespace + formula), when exported, then the value is prefixed with `'` (trimmed for check, original prefixed)
- Given a cell value of `-normal text`, when exported, then CSV contains `'-normal text` (leading dash triggers protection)
- Given a cell value of `Regular text`, when exported, then CSV contains `Regular text` (no modification)
- Given a cell value containing a comma (e.g., `Acme, Inc.`), when exported, then the cell is quoted per RFC 4180: `"Acme, Inc."`
- Given a cell value containing a double quote (e.g., `He said "hi"`), when exported, then escaped per RFC 4180: `"He said ""hi"""`
- Given a seller with zero tasks, when task export is requested, then a CSV with headers only is downloaded
- Given an invalid seller ID, when export is requested, then HTTP 404 with NOT_FOUND error

**Validation:**
```bash
npm test
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer: TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer.md

**Validation:**
```bash
npm test
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page: TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page.md

**Validation:**
```bash
npm test
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form: TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form.md

**Validation:**
```bash
npm test
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing: TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing.md

**Validation:**
```bash
npm test
npm run lint
```

### TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-deletion: TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-deletion.md

**Validation:**
```bash
npm test
npm run lint
```

### TASK-SELLER-DASHBOARD-001-seller-data-layer: TASK-SELLER-DASHBOARD-001-seller-data-layer.md

**Acceptance Criteria:**

- Given a fresh database, when `seedSellers()` runs, then exactly 4 seller records exist with the specified names and null emails
- Given `seedSellers()` has already run, when it runs again, then no duplicate records are created (idempotent)
- Given a name "arnold britto" (lowercase), when `findOrCreateSeller()` is called, then the existing "Arnold Britto" record is returned (no new record)
- Given a name " Arnold Britto " (extra whitespace), when `findOrCreateSeller()` is called, then the existing record is returned after trimming
- Given an unknown name "Jane Doe", when `findOrCreateSeller()` is called, then a new seller record is created with null email and returned

**Validation:**
```bash
npm test
npm run lint
```

### TASK-SELLER-DASHBOARD-002-seller-selector-navigation: TASK-SELLER-DASHBOARD-002-seller-selector-navigation.md

**Acceptance Criteria:**

- Given any page under `/sellers/[sellerId]/...`, when the page renders, then the seller selector is visible with all sellers listed
- Given the selector shows 4 sellers, when the user clicks "Shwetha Vincy", then the browser navigates to `/sellers/{shwetha-id}/dashboard`
- Given seller "Arnold Britto" is currently selected, when the page renders, then "Arnold Britto" has a visual active indicator
- Given only one seller exists in the system, when the page renders, then the selector still appears with that one option

**Validation:**
```bash
npm test
npm run lint
```

### TASK-SELLER-DASHBOARD-003-today-dashboard: TASK-SELLER-DASHBOARD-003-today-dashboard.md

**Acceptance Criteria:**

- Given a seller with 3 overdue tasks, when the dashboard loads, then the "Overdue" section shows exactly those 3 tasks sorted by due date ascending
- Given a seller with tasks due Monday through Friday of the current week, when the dashboard loads on Wednesday, then "Due This Week" shows tasks from Wednesday through Sunday (not past days)
- Given a seller with 15 opportunities, when the dashboard loads, then "Top Deals" shows the 10 with highest deal_size and a "View All Opportunities" link
- Given a seller with no tasks and no opportunities (Prerana), when the dashboard loads, then each section shows an empty state message (e.g., "No overdue tasks", "No tasks due this week", "No opportunities yet")
- Given a seller whose last import was March 15, when the dashboard loads, then "Last imported: Mar 15, 2025" is displayed
- Given a seller with no imports, when the dashboard loads, then "No imports yet" is displayed
- Given a task with null due_date, when the dashboard loads, then that task does NOT appear in overdue or due-this-week sections

**Validation:**
```bash
npm test
npm run lint
```

### TASK-SELLER-DASHBOARD-004-account-list-view: TASK-SELLER-DASHBOARD-004-account-list-view.md

**Acceptance Criteria:**

- Given a seller with 3 accounts, when the page loads, then all 3 accounts are listed sorted by total deal value descending
- Given an account with 5 opportunities totaling $500,000, when the page renders, then it shows "5 opportunities" and "$500,000"
- Given an account where all opportunities have null deal_size, when the page renders, then total shows "$0"
- Given clicking an account row, when the click occurs, then the browser navigates to that account's opportunity list page

**Validation:**
```bash
npm test
npm run lint
```

### TASK-SELLER-DASHBOARD-005-opportunity-list-view: TASK-SELLER-DASHBOARD-005-opportunity-list-view.md

**Acceptance Criteria:**

- Given an account with 5 opportunities of varying deal sizes, when the page loads, then opportunities are sorted by deal_size descending
- Given two opportunities with the same deal_size ($100,000), when sorted, then the one with the earlier close_date appears first
- Given an opportunity with null deal_size, when sorted, then it appears after all non-null deal_size opportunities
- Given two opportunities with the same deal_size and one has null close_date, when sorted, then the null close_date appears after non-null close_dates within that tier
- Given an opportunity with 2 open tasks and 1 completed task, when the page renders, then "2 open tasks" is shown
- Given an opportunity with 0 tasks, when the page renders, then "0 open tasks" is shown
- Given clicking an opportunity row, when the click occurs, then the browser navigates to the opportunity detail page

**Validation:**
```bash
npm test
npm run lint
```

### Milestone 1 Gate

```bash
# All tests must pass before proceeding to next milestone
npm test && npm run lint
```

## Rules

1. Follow milestone order strictly — do not skip ahead
2. Run validation commands after completing each task
3. Stop and report if 3 consecutive task failures occur
4. Do not modify tasks from future milestones while working on current
5. Mark each task complete in Documentation.md as you finish
