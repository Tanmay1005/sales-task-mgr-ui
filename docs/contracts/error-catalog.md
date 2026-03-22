| HTTP Status | Error Code | User-Facing Message | Triggered By | REQ |
|---|---|---|---|---|
| 400 | `VALIDATION_ERROR` | "The uploaded file is empty" | CSV upload with 0-byte file | REQ-002 |
| 400 | `VALIDATION_ERROR` | "No data rows found" | CSV with headers only, no data rows | REQ-002 |
| 400 | `VALIDATION_ERROR` | "File exceeds 10MB limit" | CSV file > 10MB | REQ-002 |
| 400 | `VALIDATION_ERROR` | "Only .csv files are accepted" | Non-CSV file uploaded | REQ-002 |
| 400 | `VALIDATION_ERROR` | "Could not detect column headers. Please ensure your CSV contains columns like Account Name, Opportunity Name, etc." | No row with ≥2 known keywords found | REQ-003 |
| 400 | `VALIDATION_ERROR` | "Task title is required" | Task create/update with empty title | REQ-011 |
| 400 | `VALIDATION_ERROR` | "Text input is required" | Empty text sent to parse-tasks | REQ-015 |
| 400 | `VALIDATION_ERROR` | "Invalid status value. Must be one of: open, in_progress, completed" | Task update with invalid status | REQ-011 |
| 404 | `NOT_FOUND` | "Seller not found" | Any seller-scoped endpoint with invalid ID | REQ-001 |
| 404 | `NOT_FOUND` | "Account not found" | Account detail with invalid ID | REQ-008 |
| 404 | `NOT_FOUND` | "Opportunity not found" | Opportunity detail or task create with invalid ID | REQ-010, REQ-011 |
| 404 | `NOT_FOUND` | "Task not found" | Task update/delete with invalid ID | REQ-011 |
| 500 | `IMPORT_FAILED` | "Import failed: database write error. No data was changed." | SQLite transaction failure during import | REQ-004 |
| 500 | `PARSE_FAILED` | "Task parsing is unavailable. Please create tasks manually." | Claude CLI not installed or not authenticated | REQ-015 |
| 500 | `PARSE_FAILED` | "Task parsing timed out. Please create tasks manually." | Claude CLI execution exceeds 30s timeout | REQ-015 |
| 500 | `EXPORT_FAILED` | "Failed to generate CSV export" | Error during CSV file generation | REQ-013, REQ-014 |
| 500 | `INTERNAL_ERROR` | "An unexpected error occurred. Please try again." | Catch-all for unhandled server errors | REQ-016 |

### Success Response Shapes (Mutating Endpoints)

| Endpoint | Method | Status | Response Shape |
|---|---|---|---|
| `/sellers/{id}/import/confirm` | POST | 201 | `ImportSummary { accountsCreated, accountsUpdated, opportunitiesCreated, opportunitiesUpdated, totalDealValue, errors[] }` |
| `/opportunities/{id}/tasks` | POST | 201 | `Task { id, title, description, owner, due_date, status, opportunity_id, created_at, updated_at }` |
| `/tasks/{id}` | PATCH | 200 | `Task { id, title, description, owner, due_date, status, opportunity_id, created_at, updated_at }` |
| `/tasks/{id}` | DELETE | 200 | `{ deleted: true }` |

<!-- ALIGNMENT CHECK: Error codes ↔ Endpoints
  VALIDATION_ERROR → used in POST .../import/upload, POST .../import/confirm, POST .../tasks, PATCH /tasks/{id}, POST .../parse-tasks ✓
  NOT_FOUND → used in all {id}-parameterized endpoints ✓
  IMPORT_FAILED → used in POST .../import/confirm ✓
  PARSE_FAILED → used in POST .../parse-tasks ✓
  EXPORT_FAILED → used in GET .../export/tasks, GET .../export/opportunities ✓
  INTERNAL_ERROR → used as catch-all across all endpoints ✓
  All error codes appear in at least one endpoint's error responses. ✓
-->