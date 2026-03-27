# Acceptance Test Plan

## Execution Order

1. BND-001
2. BND-005
3. E2E-001
4. BND-002
5. BND-006
6. E2E-002
7. E2E-003
8. E2E-004
9. BND-004
10. E2E-005
11. E2E-006
12. E2E-007
13. E2E-008
14. E2E-009
15. BND-003
16. E2E-010
17. E2E-011
18. E2E-012
19. E2E-013
20. INT-001
21. INT-002
22. INT-003
23. INT-004
24. NEG-001
25. NEG-002
26. NEG-003
27. NEG-004
28. NEG-005
29. NEG-006
30. NEG-007
31. NEG-008

## E2E Scenarios

### E2E-001: Upload a valid Salesforce CSV file, verify the import summary is displayed with correct counts, confirm the import, and verify redirect to Today dashboard

**Scenario:** Upload a valid Salesforce CSV file and see import summary before confirming
**Acceptance:** User uploads CSV, sees summary (seller count, account count, opportunity count, total pipeline value), confirms, and is redirected to Today dashboard
**Critical:** Yes

**Setup:**
- Start the application with an empty database (no sellers, accounts, or opportunities)
- Prepare a valid CSV file matching the sample-data.csv format (107 rows, 14 metadata preamble rows, header at row 15, data starting at row 16)
- Navigate to the application root URL
- Click the 'Add data' CTA or import button to open the file picker
- Select and upload the prepared CSV file

**Assertions:**
- POST /api/import/preview returns HTTP 200 with a JSON response containing seller_count, account_count, opportunity_count, and total_pipeline_value fields
- The import summary UI displays the correct number of sellers detected from the Opportunity Owner column
- The import summary UI displays the correct number of unique accounts
- The import summary UI displays the correct number of opportunities (107)
- The total pipeline value is displayed formatted as currency with $ and comma separators (approximately $47M)
- A 'Confirm Import' button and a 'Cancel' button are visible
- After clicking 'Confirm Import', POST /api/import/confirm returns HTTP 200 with counts matching the preview
- After confirmation, the browser redirects to the Today dashboard page for the first seller alphabetically
- The URL contains a ?seller=<id> query parameter
- The sellers, accounts, and opportunities tables in the database contain the expected number of records

### E2E-002: Verify the first-run empty state experience shows an import CTA, and after CSV import sellers are auto-created from the Opportunity Owner column with redirect to the first seller alphabetically

**Scenario:** First-run experience shows empty state with import CTA, sellers created only after CSV import
**Acceptance:** On first run, app shows full-page empty state with 'Add data' CTA. After CSV import, sellers table is populated from Opportunity Owner column. Redirect to first seller's dashboard alphabetically
**Critical:** Yes

**Setup:**
- Start the application with a fresh empty database (delete or reset sales-tasks.db)
- Navigate to the application root URL

**Assertions:**
- The sellers table in the database is empty on first run
- The application displays a full-page empty state (not an empty dashboard or empty dropdown)
- An 'Add data' CTA with a plus icon is visible that opens a file picker
- No seller dropdown is populated (no sellers exist)
- After uploading and confirming a valid CSV with 3 Opportunity Owners (Arnold Britto, Shwetha Vincy, Gautam Kotwal), exactly 3 seller records are created in the sellers table
- Seller names match the Opportunity Owner column values from the CSV
- After import, the browser redirects to the first seller's dashboard alphabetically (Arnold Britto)
- The seller dropdown now lists all 3 sellers in alphabetical order

### E2E-003: Verify the Today dashboard displays four sections (overdue tasks, due this week, unscheduled, top 5 deals) with correct task categorization, styling, and deal sorting

**Scenario:** Today dashboard displays four sections with correct task categorization and top deals
**Acceptance:** Dashboard shows overdue tasks styled red, tasks due this week, unscheduled tasks with 'No due date' label, and top 5 opportunities by deal_size descending. Each item links to opportunity detail page
**Critical:** Yes

**Setup:**
- Import a valid CSV to populate sellers, accounts, and opportunities
- Create tasks with various states: (a) task with due_date in the past and status 'open' (overdue), (b) task with due_date within the current ISO week and status 'open' (due this week), (c) task with due_date NULL and status 'open' (unscheduled), (d) task with status 'completed' (should not appear in task sections)
- Ensure the selected seller has at least 5 opportunities with varying deal_size values
- Navigate to the Today dashboard for the selected seller

**Assertions:**
- The dashboard contains four distinct sections: overdue tasks, tasks due this week, unscheduled tasks, and top deals
- Overdue tasks section shows only tasks where due_date < today AND status ≠ completed
- Overdue tasks are styled with red coloring
- Each overdue task displays: opportunity name, task title, owner, and days overdue count
- Tasks due this week section shows tasks where due_date is between today and end of current ISO week (Sunday) AND status ≠ completed
- Each 'this week' task displays: opportunity name, task title, owner, and due date
- Unscheduled tasks section shows tasks where due_date IS NULL AND status ≠ completed
- Each unscheduled task displays: opportunity name, task title, owner, and 'No due date' label
- Completed tasks do not appear in any of the three task sections
- Top deals section shows exactly 5 opportunities sorted by deal_size descending
- Each top deal displays: opportunity name, account name, deal size (formatted as currency), and stage
- Tie-breaking for equal deal_size is by opportunity name ascending
- Each task item and each deal item links to the corresponding opportunity detail page

**Dependencies:** E2E-001

### E2E-004: Create a task on an opportunity detail page with required title and optional fields, verify it appears immediately in the task list

**Scenario:** Create a task on an opportunity detail page with required and optional fields
**Acceptance:** Task created with title (required), optional owner/due_date/status. Task appears immediately in task list. Missing optional fields displayed as '—'
**Critical:** Yes

**Setup:**
- Import a valid CSV to populate data
- Navigate to an opportunity detail page for a known opportunity
- Locate the 'Add Task' form on the page

**Assertions:**
- The task creation form contains fields: title (text input), owner (text input), due_date (date picker), status (dropdown with options: open, in_progress, completed)
- Status dropdown defaults to 'open'
- Submitting with a valid title creates the task and returns {success: true, task: {...}}
- The newly created task appears immediately in the task list without a full page reload (revalidatePath triggers refresh)
- The task's created_at and updated_at timestamps are set to current UTC time
- Creating a task with only the title (leaving owner, due_date empty) succeeds
- Missing optional fields (owner, due_date) are displayed as '—' in the task list
- The submit button is disabled while the server action is in-flight to prevent duplicate creation

**Dependencies:** E2E-001

### E2E-005: Edit a task field inline by clicking on it, verify save on blur/Enter only when value changed, and revert on Escape

**Scenario:** Edit a task field inline, save on blur/Enter, revert on Escape
**Acceptance:** Clicking a task field transforms it to input. Enter/blur saves only if value changed. Escape reverts. updated_at timestamp updates on edit
**Critical:** Yes

**Setup:**
- Import a valid CSV and create a task with title 'Original Title', owner 'Alice', due_date '2026-04-15', status 'open'
- Navigate to the opportunity detail page containing the task
- Note the task's current updated_at timestamp

**Assertions:**
- Clicking on the task title field transforms it into an editable text input with the current value
- Changing the title to 'Updated Title' and pressing Enter saves the change
- After Enter save, the field displays 'Updated Title' and the database record is updated
- The updated_at timestamp is newer than the original timestamp after a successful edit
- Clicking on the owner field, changing it to 'Bob', and clicking away (blur) saves the change
- Clicking on a field and pressing Escape reverts to the previous value without saving
- Clicking on a field, making no changes, and blurring does NOT trigger a save (no network request)
- The server action validates the edited field using the same rules as creation (e.g., title 1-500 chars)

**Dependencies:** E2E-004

### E2E-006: Toggle task completion status and verify visual distinction (strikethrough/muted), sorting to bottom, and toggle-back behavior

**Scenario:** Toggle task completion status and verify visual distinction
**Acceptance:** Toggling marks task as completed with strikethrough/muted styling. Completed tasks remain visible, sorted to bottom. Toggling back restores normal styling
**Critical:** Yes

**Setup:**
- Import a valid CSV and create multiple tasks on one opportunity: (a) 'Task A' with status 'open', (b) 'Task B' with status 'open', (c) 'Task C' with status 'in_progress'
- Navigate to the opportunity detail page

**Assertions:**
- Toggling 'Task A' to completed changes its status to 'completed' in the database
- Completed 'Task A' renders with strikethrough text and muted (gray) styling
- Completed 'Task A' remains visible in the task list (not hidden)
- Completed tasks are sorted to the bottom of the task list (after open and in_progress tasks)
- Toggling 'Task A' back to open restores normal styling (no strikethrough, no muted color)
- After toggle-back, 'Task A' status is 'open' in the database
- Toggling 'Task C' (in_progress) to completed goes directly to 'completed' (skips open)
- Toggling a completed task that was previously 'in_progress' restores it to 'open' (not back to in_progress)

**Dependencies:** E2E-004

### E2E-007: Delete a task via the delete button with confirmation dialog, verify dialog content, confirm deletes, cancel preserves

**Scenario:** Delete a task with confirmation dialog
**Acceptance:** Delete button shows confirmation dialog with task title. Confirm deletes task and refreshes list. Cancel dismisses dialog without changes
**Critical:** Yes

**Setup:**
- Import a valid CSV and create a task with title 'Task to Delete' on an opportunity
- Navigate to the opportunity detail page containing the task

**Assertions:**
- Clicking the delete button on 'Task to Delete' shows a confirmation dialog
- The dialog text reads: "Delete task 'Task to Delete'? This cannot be undone."
- Clicking 'Cancel' on the dialog dismisses it without deleting the task
- The task remains in the list and in the database after cancel
- Clicking the delete button again and then clicking 'Confirm' deletes the task
- After confirmation, the task is removed from the database
- The task list refreshes and the deleted task no longer appears
- The dialog traps focus and is dismissible via Escape key

**Dependencies:** E2E-004

### E2E-008: Switch between seller profiles using the nav-bar dropdown and verify dashboard reload, URL persistence, and localStorage persistence

**Scenario:** Switch between seller profiles using nav-bar dropdown
**Acceptance:** Dropdown lists all sellers alphabetically. Selecting a seller reloads dashboard. Selected seller persists in URL param (?seller=<id>) and localStorage
**Critical:** Yes

**Setup:**
- Import a valid CSV with multiple sellers (e.g., Arnold Britto, Gautam Kotwal, Shwetha Vincy)
- Navigate to the Today dashboard for the first seller

**Assertions:**
- The nav-bar dropdown lists all sellers in alphabetical order: Arnold Britto, Gautam Kotwal, Shwetha Vincy
- The dropdown is visible on all pages (dashboard, opportunity list, opportunity detail)
- Selecting 'Gautam Kotwal' from the dropdown reloads the dashboard with Gautam's data
- The URL updates to include ?seller=<gautam_id>
- localStorage stores the selected seller ID as the default
- Navigating to the app URL without ?seller= param loads the seller from localStorage
- Selecting 'Shwetha Vincy' updates both the URL param and localStorage
- The dashboard content (tasks, top deals) reflects the newly selected seller's data

**Dependencies:** E2E-001

### E2E-009: Export tasks and opportunities as CSV files for the selected seller, verifying column structure and file download

**Scenario:** Export tasks and opportunities as CSV files for selected seller
**Acceptance:** Tasks CSV includes Account Name, Opportunity Name, Deal Size, Task Title, Owner, Due Date, Status, Created At. Opportunities CSV sorted by deal_size descending. Files download in browser
**Critical:** Yes

**Setup:**
- Import a valid CSV to populate sellers, accounts, and opportunities
- Create several tasks across different opportunities for a specific seller
- Navigate to the application as the target seller

**Assertions:**
- Clicking export tasks triggers a file download in the browser
- The tasks CSV file has headers: Account Name, Opportunity Name, Deal Size, Task Title, Owner, Due Date, Status, Created At
- The tasks CSV contains all tasks across all opportunities for the selected seller
- Deal size in the tasks CSV is a raw number (no $ or comma formatting)
- Null fields in the CSV are exported as empty strings (not the literal 'null')
- The response Content-Type is text/csv
- The Content-Disposition header contains the seller name and date in the filename
- Clicking export opportunities triggers a separate file download
- The opportunities CSV is sorted by deal_size descending
- The opportunities CSV contains columns: Account Name, Opportunity Name, Deal Size, Stage, Close Date, Probability, Next Step, Lead Source, Type, Age, Created Date

**Dependencies:** E2E-001, E2E-004

### E2E-010: View the opportunity list sorted by deal size descending with currency formatting, null handling, pagination at 25 per page, and stable tie-breaking

**Scenario:** View opportunity list sorted by deal size with pagination
**Acceptance:** Opportunities sorted by deal_size descending, tie-break by name ascending. Deal size formatted as currency. Null deal sizes sort to bottom. Paginate at 25 per page with numbered controls
**Critical:** Yes

**Setup:**
- Import a valid CSV with a seller having more than 25 opportunities with varying deal_size values, including some with null deal_size and some with equal deal_size
- Navigate to the opportunity list view for that seller

**Assertions:**
- Opportunities are sorted by deal_size descending (highest value first)
- Opportunities with equal deal_size are tie-broken by opportunity name ascending
- Deal size values are formatted as currency ($X,XXX)
- Opportunities with null deal_size display '—' and are sorted to the bottom of the list
- The first page shows exactly 25 opportunities
- Pagination controls are visible with numbered page buttons and Previous/Next buttons
- Clicking page 2 shows the next set of opportunities maintaining the sort order
- Each opportunity row is clickable and navigates to the opportunity detail page
- The table displays columns: Opportunity Name, Account Name, Deal Size, Stage, Close Date, Task Count

**Dependencies:** E2E-001

### E2E-011: View the opportunity detail page with all metadata fields displayed correctly and task list sorted by status then due_date then created_at

**Scenario:** View opportunity detail page with metadata and task list
**Acceptance:** All opportunity fields displayed with null shown as '—'. Metadata section is read-only. Task list sorted by status (open→in_progress→completed), then due_date ascending (nulls last), then created_at
**Critical:** Yes

**Setup:**
- Import a valid CSV with opportunities that have various field values including some null fields
- Create tasks on one opportunity with varying statuses (open, in_progress, completed), due dates (past, future, null), and created_at times
- Navigate to that opportunity's detail page

**Assertions:**
- The top section displays: opportunity name, account name, deal size (currency formatted), stage, close date, probability, next step, lead source, and type
- Null fields in the metadata section display as '—'
- The metadata section is read-only (no edit controls on opportunity fields)
- The bottom section contains a task list and task creation form
- Tasks are sorted first by status: open tasks first, then in_progress, then completed
- Within each status group, tasks are sorted by due_date ascending
- Tasks with null due_date sort last within their status group
- Tasks with the same status and due_date are sorted by created_at ascending as final tie-break
- Each task shows title, owner, due date, and status with appropriate controls (edit, toggle, delete)

**Dependencies:** E2E-001

### E2E-012: Verify the CSV parser auto-detects the header row by scanning for ≥3 known keywords, skips preamble rows, and parses currency/percentage/date/boolean fields correctly

**Scenario:** CSV parser auto-detects header row by scanning for ≥3 known keywords, skipping preamble
**Acceptance:** Header found by scanning for row with ≥3 known keywords (case-insensitive). First matching row used. All rows above discarded. Currency/percentage/date fields parsed correctly per rules
**Critical:** Yes

**Setup:**
- Prepare a CSV file with 14 metadata preamble rows (report title, filters, timestamps) followed by a header row containing known keywords (Account Name, Opportunity Name, Total Opportunity Amount, Stage, etc.) and data rows
- Upload the CSV via POST /api/import/preview

**Assertions:**
- The parser scans from row 0 downward and identifies the first row with ≥3 known keywords (case-insensitive) as the header
- All rows above the detected header row are discarded (14 preamble rows skipped)
- Column matching is case-insensitive (e.g., 'account name' matches 'Account Name')
- Currency values like '$1,234,567.00' are parsed as float 1234567.00 after stripping $, commas
- Percentage values like '75%' are stored as 0.75 (stripped % and divided by 100)
- Date 'M/D/YYYY' format (e.g., '3/25/2026') is parsed correctly
- Date 'YYYY-MM-DD' format is parsed correctly
- Date 'D-Mon-YY' format with two-digit year uses pivot: 00-49→2000s, 50-99→1900s
- Boolean field 'Renewal' maps Yes/True/1→true, everything else→false
- Unparseable values for numeric/date fields are stored as null (not rejected)
- The preview response includes correctly typed opportunity objects

### E2E-013: Re-import a CSV and verify that existing records are updated by name match, tasks on upserted opportunities are preserved, absent opportunities are not deleted, and the operation is atomic

**Scenario:** Re-import CSV updates existing records and preserves tasks on upserted opportunities
**Acceptance:** Duplicate accounts/opportunities updated by normalized name match. Tasks on updated opportunities preserved unchanged. Absent opportunities not deleted. All-or-nothing transaction
**Critical:** Yes

**Setup:**
- Import the original CSV to create initial sellers, accounts, and opportunities
- Create tasks on at least 2 existing opportunities
- Prepare a modified CSV where: (a) one existing opportunity has an updated deal_size, (b) one new opportunity is added, (c) one existing opportunity is absent from the new CSV
- Upload and confirm the modified CSV

**Assertions:**
- The existing opportunity with updated deal_size has its deal_size field overwritten in the database
- Tasks attached to the updated opportunity remain unchanged (same id, title, owner, due_date, status)
- The new opportunity from the modified CSV is created as a new record
- The opportunity absent from the new CSV is NOT deleted — it remains in the database with its original data
- Tasks on the absent opportunity remain unchanged
- Account matching is case-insensitive and whitespace-normalized (trimmed, collapsed spaces)
- Opportunity matching is case-insensitive and whitespace-normalized
- The import is all-or-nothing: if any row fails validation, no records are created or updated
- The updated_at timestamp is refreshed on upserted records

**Dependencies:** E2E-001

## NEGATIVE Scenarios

### NEG-001: Upload non-CSV files and verify rejection with specific error codes for invalid type, oversized file, and empty CSV

**Scenario:** Upload non-CSV file and verify rejection with proper error
**Acceptance:** Non-CSV file returns {error: 'invalid_file_type', message: 'Only .csv files are accepted'}. File >10MB returns {error: 'file_too_large'}. Empty CSV returns {error: 'empty_file'}
**Critical:** Yes

**Setup:**
- Prepare test files: (a) a .txt file, (b) a .xlsx file, (c) a .csv file larger than 10MB, (d) an empty .csv file (0 bytes)
- Navigate to the import page

**Assertions:**
- Uploading the .txt file returns {error: 'invalid_file_type', message: 'Only .csv files are accepted'}
- Uploading the .xlsx file returns {error: 'invalid_file_type', message: 'Only .csv files are accepted'}
- Uploading the >10MB .csv file returns {error: 'file_too_large'} with HTTP 413
- Uploading the empty .csv file returns {error: 'empty_file', message: 'The uploaded file contains no data'}
- No records are created in the database for any rejected upload
- File type validation checks the .csv extension (case-insensitive), not MIME type

### NEG-002: Upload a non-UTF-8 encoded file with .csv extension and verify encoding error response, and verify BOM stripping for valid UTF-8 with BOM

**Scenario:** Upload non-UTF-8 encoded file and verify encoding error
**Acceptance:** Non-UTF-8 file returns {error: 'unsupported_encoding', message: 'File must be UTF-8 encoded. Please re-export your CSV as UTF-8.'}. BOM marker stripped if present
**Critical:** Yes

**Setup:**
- Prepare a .csv file encoded as UTF-16 or Latin-1 with characters that are invalid UTF-8 byte sequences
- Prepare a valid UTF-8 CSV file with a BOM marker (0xEF 0xBB 0xBF) at the start
- Upload each file via POST /api/import/preview

**Assertions:**
- The non-UTF-8 file returns HTTP 400 with {error: 'unsupported_encoding', message: 'File must be UTF-8 encoded. Please re-export your CSV as UTF-8.'}
- No records are created or staged for the non-UTF-8 file
- The UTF-8 file with BOM is accepted and parsed successfully
- The BOM marker is stripped and does not appear as part of the first column header or data

### NEG-003: Upload a CSV where no row contains ≥3 known column keywords and verify the no_header_found error

**Scenario:** Upload CSV with no recognizable header row
**Acceptance:** Returns {error: 'no_header_found', message: 'Could not detect a header row in the CSV'}
**Critical:** Yes

**Setup:**
- Prepare a CSV file with rows containing only unrecognized column headers (e.g., 'Foo, Bar, Baz, Qux') and some data rows
- Upload the file via POST /api/import/preview

**Assertions:**
- The response returns HTTP 400 with {error: 'no_header_found', message: 'Could not detect a header row in the CSV'}
- No records are created or staged in the database
- The parser scanned all rows and found none matching the ≥3 known keywords threshold

### NEG-004: Upload a valid CSV that is missing the Opportunity Owner column entirely and verify the missing_owner_column error during preview

**Scenario:** Upload CSV missing the Opportunity Owner column
**Acceptance:** Returns {error: 'missing_owner_column', message: 'CSV must contain an Opportunity Owner column. Re-export from Salesforce with this field included.'}
**Critical:** Yes

**Setup:**
- Prepare a CSV file with valid headers (Account Name, Opportunity Name, Amount, Stage) but without an 'Opportunity Owner' column
- Upload the file via POST /api/import/preview

**Assertions:**
- The response returns HTTP 400 with {error: 'missing_owner_column', message: "CSV must contain an 'Opportunity Owner' column. Re-export from Salesforce with this field included."}
- The error is returned during the preview step, not during confirm
- No data is staged in the import_staging table

### NEG-005: Attempt to create tasks with invalid titles: empty string, whitespace-only, and title exceeding 500 characters

**Scenario:** Attempt to create a task with empty or whitespace-only title
**Acceptance:** Empty title shows inline validation error. Whitespace-only title rejected. Title >500 chars rejected with 'Title must be 500 characters or fewer'
**Critical:** Yes

**Setup:**
- Import a valid CSV and navigate to an opportunity detail page
- Locate the task creation form

**Assertions:**
- Submitting a task with an empty title shows an inline validation error on the title field
- The form does not submit and no network request is made for an empty title
- Submitting a task with title '   ' (whitespace only) is rejected with a validation error
- Submitting a task with a title of 501+ characters returns validation error 'Title must be 500 characters or fewer'
- Submitting a task with exactly 500 characters succeeds
- No task records are created in the database for any of the invalid submissions

**Dependencies:** E2E-001

### NEG-006: Attempt to confirm an import with expired, invalid, or already-used tokens and verify proper error handling

**Scenario:** Attempt to confirm import with expired, invalid, or already-used token
**Acceptance:** Returns HTTP 400 with {error: 'invalid_token', message: 'Import session expired or already confirmed. Please re-upload the CSV.'}
**Critical:** Yes

**Setup:**
- Upload a valid CSV via POST /api/import/preview to obtain an import_token
- Confirm the import using the token via POST /api/import/confirm (consuming the token)
- Wait for or simulate token expiry (>10 minutes) for a second token

**Assertions:**
- POST /api/import/confirm with the already-used token returns HTTP 400 with {error: 'invalid_token', message: 'Import session expired or already confirmed. Please re-upload the CSV.'}
- POST /api/import/confirm with a random UUID returns HTTP 400 with the same invalid_token error
- POST /api/import/confirm with an expired token (>10 minutes old) returns HTTP 400 with the same invalid_token error
- No data is committed to permanent tables for any of these invalid confirm attempts
- Concurrent confirm requests for the same valid token: exactly one succeeds, the other returns the invalid_token error

**Dependencies:** E2E-001

### NEG-007: Navigate to an opportunity detail page using a nonexistent opportunity ID and verify 404 page is shown

**Scenario:** Navigate to opportunity detail page with invalid ID
**Acceptance:** Shows 404 page for nonexistent opportunity ID
**Critical:** Yes

**Setup:**
- Import a valid CSV to populate the database
- Navigate to /opportunity/<nonexistent-uuid> where the UUID does not exist in the opportunities table

**Assertions:**
- The page displays a 404 error page (not a blank page or crash)
- The 404 page does not expose any database internals or stack traces
- The nav-bar with seller dropdown remains visible on the 404 page

### NEG-008: Attempt CSV export with a nonexistent or invalid seller ID and verify 404 error response

**Scenario:** Attempt CSV export with invalid seller ID
**Acceptance:** Returns HTTP 404 with {error: 'seller_not_found', message: 'Seller not found'} for both tasks and opportunities export endpoints
**Critical:** Yes

**Setup:**
- Import a valid CSV to populate the database
- Note a valid seller ID and a nonexistent UUID

**Assertions:**
- GET /api/export/tasks?seller_id=<nonexistent-uuid> returns HTTP 404 with {error: 'seller_not_found', message: 'Seller not found'}
- GET /api/export/opportunities?seller_id=<nonexistent-uuid> returns HTTP 404 with {error: 'seller_not_found', message: 'Seller not found'}
- The response Content-Type is application/json (not text/csv) for error responses
- No file download is triggered for invalid seller IDs

## INTEGRATION Scenarios

### INT-001: Verify the two-step import flow with staging table, token lifecycle, and TTL expiry behavior

**Scenario:** Preview/confirm two-step import flow with staging table and token expiry
**Acceptance:** Preview returns summary + import_token with staging data. Confirm moves staged data to permanent tables. Cancel/TTL expiry discards staging data. Expiry indicator visible in UI

**Setup:**
- Start with an empty database
- Upload a valid CSV via POST /api/import/preview

**Assertions:**
- Preview response includes a summary object with seller count, account count, opportunity count, and total_pipeline_value
- Preview response includes an import_token (UUID format)
- Parsed data is stored in the import_staging table keyed by import_token with a created_at timestamp
- No records exist in the permanent sellers, accounts, or opportunities tables after preview only
- POST /api/import/confirm with the valid token moves staged data to permanent tables
- After successful confirm, the import_staging rows for that token are deleted
- The token cannot be reused after successful confirm
- If the user does not confirm within 10 minutes, the staging data is eligible for cleanup
- A startup cleanup job deletes all staging rows older than 10 minutes
- The UI shows a visible expiry indicator (countdown or 'expires in ~N minutes')

### INT-002: Verify page views are logged server-side on every page render without blocking the page response

**Scenario:** Page views logged server-side without blocking page render
**Acceptance:** Every page render logs to page_views table (id, seller_id, page, viewed_at). Insert failures do not block page response. Null seller_id when no seller selected

**Setup:**
- Import a valid CSV and select a seller
- Clear or note the current state of the page_views table
- Navigate to multiple pages: Today dashboard, opportunity list, an opportunity detail page

**Assertions:**
- Each page navigation inserts a row into the page_views table
- Each page_view row contains: id (text), seller_id (text, matching selected seller), page (text, matching the page path), viewed_at (ISO 8601 timestamp)
- Page renders are not delayed or blocked by page_view insert operations
- If the page_views insert fails (simulate by corrupting table), the page still renders normally
- Navigating to the landing page with no seller selected logs a page_view with seller_id = null
- The page_views table correctly tracks the chronological order of page visits

**Dependencies:** E2E-001

### INT-003: Verify the health check endpoint responds correctly, quickly, and without database dependency

**Scenario:** Health check endpoint responds correctly without database query
**Acceptance:** GET /api/health returns {status: 'ok', timestamp: ISO8601} with HTTP 200. Responds within 100ms. No database query

**Setup:**
- Start the application (database state is irrelevant)

**Assertions:**
- GET /api/health returns HTTP 200
- Response body is {status: 'ok', timestamp: '<ISO 8601 string>'}
- The timestamp is a valid ISO 8601 datetime string
- Response time is under 100ms
- Content-Type is application/json
- The endpoint does not execute any database queries (verify by monitoring SQLite or mocking the DB layer to throw — health should still return 200)

### INT-004: Verify all API error responses use the canonical JSON shape with correct HTTP status codes and no stack traces

**Scenario:** All API errors return canonical JSON error shape
**Acceptance:** API routes return {error: '<snake_case>', message: '<description>'} with correct HTTP status codes (400/404/413/500). Server actions return {success: false, error, message}. No stack traces in production

**Setup:**
- Prepare requests that trigger various error conditions across different API routes
- Set NODE_ENV to production to verify no stack traces leak

**Assertions:**
- POST /api/import/preview with invalid file returns {error: '<snake_case>', message: '<description>'} with HTTP 400
- GET /api/export/tasks?seller_id=invalid returns {error: 'seller_not_found', message: 'Seller not found'} with HTTP 404
- POST /api/import/preview with >10MB file returns error with HTTP 413
- Server action failures return {success: false, error: '<code>', message: '<description>'}
- No error response in production contains stack traces or internal implementation details
- All error responses have Content-Type: application/json
- Error codes use snake_case format consistently across all endpoints

## BOUNDARY Scenarios

### BND-001: Verify correct parsing of currency, percentage, date, and boolean values from CSV including edge cases and format variations

**Scenario:** Parse currency, percentage, date, and boolean values from CSV with various formats
**Acceptance:** Currency: strip symbols/commas, parse as float. Percentage: strip %, divide by 100. Dates: parse M/D/YYYY, YYYY-MM-DD, MM/DD/YYYY, D-Mon-YY with two-digit year pivot (00-49→2000s, 50-99→1900s). Boolean: Yes/True/1→true, else false. Unparseable values stored as null

**Setup:**
- Prepare a CSV with rows containing: (a) currency values: '$1,234,567.00', 'USD 500', '£1000', '0', empty, 'abc', (b) percentage values: '75%', '0%', '100%', empty, (c) date values: '3/25/2026', '2026-03-25', '03/25/2026', '25-Mar-26', '15-Jan-99', '1-Feb-05', empty, 'not-a-date', (d) boolean values: 'Yes', 'True', '1', 'No', 'False', '0', '', 'maybe'
- Upload the CSV via POST /api/import/preview

**Assertions:**
- Currency '$1,234,567.00' parses to float 1234567.00
- Currency 'USD 500' parses to float 500.00
- Currency '£1000' parses to float 1000.00
- Currency 'abc' (non-numeric after stripping) stores as null
- Empty currency field stores as null
- Percentage '75%' stores as 0.75
- Percentage '100%' stores as 1.0
- Percentage '0%' stores as 0.0
- Date '3/25/2026' (M/D/YYYY) parses to '2026-03-25'
- Date '2026-03-25' (YYYY-MM-DD) parses to '2026-03-25'
- Date '03/25/2026' (MM/DD/YYYY) parses to '2026-03-25'
- Date '25-Mar-26' (D-Mon-YY) parses to '2026-03-25' (26→2026 per pivot rule 00-49→2000s)
- Date '15-Jan-99' parses to '1999-01-15' (99→1999 per pivot rule 50-99→1900s)
- Date '1-Feb-05' parses to '2005-02-01' (05→2005 per pivot rule)
- Date 'not-a-date' stores as null
- Boolean 'Yes' stores as true; 'True' stores as true; '1' stores as true
- Boolean 'No' stores as false; 'False' stores as false; '0' stores as false; '' stores as false; 'maybe' stores as false

### BND-002: Handle invalid seller ID in URL, missing localStorage, and no-sellers-in-DB edge cases for seller navigation

**Scenario:** Handle invalid seller ID in URL and missing localStorage gracefully
**Acceptance:** Invalid seller_id in URL redirects to localStorage default, then first alphabetically. No sellers in DB redirects to import empty state. localStorage unavailable falls back to first alphabetically

**Setup:**
- Import a valid CSV to populate sellers
- Note a valid seller ID and the first seller alphabetically

**Assertions:**
- Navigating with ?seller=<invalid-uuid> redirects to the seller stored in localStorage
- If localStorage has a valid seller ID, that seller's dashboard loads
- If localStorage is empty or has an invalid ID, redirects to the first seller alphabetically
- With no sellers in the database (empty DB), navigating to any page redirects to the import empty state page
- The empty state page shows an 'Add data' CTA with plus icon and file picker, not an empty dropdown
- In private browsing mode (localStorage unavailable), the app falls back to first seller alphabetically without throwing an error

**Dependencies:** E2E-001

### BND-003: Verify CSV export prevents formula injection by prefixing dangerous characters and handles RFC 4180 quoting correctly

**Scenario:** CSV export prevents formula injection in cell values
**Acceptance:** Values starting with =, +, -, @, tab, or carriage return are prefixed with single quote in exported CSV. Null fields exported as empty string. Deal size as raw number. Commas in titles properly quoted per RFC 4180

**Setup:**
- Import a valid CSV and create tasks with titles containing potentially dangerous values: '=SUM(A1:A10)', '+cmd|open', '-system()', '@import', a title starting with tab character, a title starting with carriage return
- Create a task with a comma in the title: 'Follow up, send email'
- Create a task with a null due_date
- Export tasks CSV for the seller

**Assertions:**
- Task title '=SUM(A1:A10)' is exported as "'=SUM(A1:A10)" (prefixed with single quote)
- Task title '+cmd|open' is exported with a leading single quote prefix
- Task title '-system()' is exported with a leading single quote prefix
- Task title '@import' is exported with a leading single quote prefix
- Task title starting with tab is exported with a leading single quote prefix
- Task title starting with carriage return is exported with a leading single quote prefix
- Task title 'Follow up, send email' is properly quoted per RFC 4180 (enclosed in double quotes)
- Null fields are exported as empty strings (no 'null' literal)
- Deal size is exported as a raw number without currency formatting

**Dependencies:** E2E-009

### BND-004: Verify rapid toggle clicks are debounced at ≥300ms and the toggle is disabled while the server action is in-flight

**Scenario:** Rapid toggle clicks are debounced to prevent double-toggle
**Acceptance:** Toggle debounced at ≥300ms. Toggle disabled while server action in-flight. Task in 'in_progress' goes directly to 'completed' on toggle

**Setup:**
- Import a valid CSV and create a task with status 'open'
- Navigate to the opportunity detail page containing the task

**Assertions:**
- Clicking the toggle rapidly twice within 300ms results in only one status change (not a double-toggle back to original)
- The toggle control is visually disabled (unclickable) while the server action is in-flight
- After the server action completes, the toggle becomes clickable again
- A task with status 'in_progress' goes directly to 'completed' on toggle (does not pass through 'open')
- The debounce interval is at least 300ms between accepted toggle actions
- The final database state after rapid clicking is consistent with exactly one toggle operation

**Dependencies:** E2E-004

### BND-005: Verify seller matching normalizes whitespace, is case-insensitive, handles empty owner fields, and auto-creates new sellers

**Scenario:** Seller matching normalizes whitespace and is case-insensitive
**Acceptance:** Extra whitespace collapsed to single spaces. Matching is case-insensitive and trimmed. Empty owner field creates 'Unassigned' seller. New unrecognized names auto-create seller records

**Setup:**
- Prepare a CSV with Opportunity Owner values: 'Arnold Britto', 'arnold britto', 'Arnold  Britto' (double space), '  Arnold Britto  ' (leading/trailing spaces), '' (empty), 'New Seller Name'
- Upload via POST /api/import/preview

**Assertions:**
- 'Arnold Britto', 'arnold britto', 'Arnold  Britto', and '  Arnold Britto  ' all match to the same single seller record
- Extra whitespace is collapsed to single spaces before matching
- Matching is case-insensitive and trimmed
- The empty owner field row is associated with a seller named 'Unassigned'
- 'New Seller Name' (unrecognized) auto-creates a new seller record with that name and no email
- After import, the sellers table contains exactly: Arnold Britto, Unassigned, and New Seller Name (deduplicated)

### BND-006: Verify dashboard empty states for sellers with no tasks, no opportunities, and fewer than 5 opportunities

**Scenario:** Dashboard empty states for sellers with no tasks or no opportunities
**Acceptance:** No tasks: shows 'No tasks yet — import a CSV and create tasks to see your daily priorities'. No opportunities: shows 'No opportunities found — import a CSV to get started'. 1-4 opportunities: Top deals shows all (fewer than 5 is valid)

**Setup:**
- Import a CSV that creates multiple sellers
- Ensure one seller has opportunities but no tasks
- Ensure one seller has no opportunities at all (create a seller with no CSV rows — e.g., via a row with empty opportunity data or manually)
- Ensure one seller has exactly 3 opportunities with tasks
- Navigate to each seller's Today dashboard

**Assertions:**
- Seller with no tasks shows the message: 'No tasks yet — import a CSV and create tasks to see your daily priorities'
- Seller with no opportunities shows the message: 'No opportunities found — import a CSV to get started'
- Seller with 3 opportunities shows all 3 in the Top Deals section (fewer than 5 is valid, no error)
- The Top Deals section does not show placeholder rows or 'no data' for the missing 2 slots
- The task sections (overdue, this week, unscheduled) show appropriate empty states when no tasks match their criteria

**Dependencies:** E2E-001
