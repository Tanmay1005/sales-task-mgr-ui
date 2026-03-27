### Error Catalog

All errors conform to REQ-018 canonical shape: `{"error": "<code>", "message": "<message>"}`

#### Client Errors (4xx)

| HTTP Status | Error Code | Message | Source REQ | Endpoint(s) |
|-------------|-----------|---------|------------|-------------|
| 400 | `invalid_file_type` | Only .csv files are accepted | REQ-002 | `POST /api/import` |
| 400 | `empty_file` | The uploaded file contains no data | REQ-002 | `POST /api/import` |
| 400 | `no_data_rows` | No data rows found after header detection | REQ-002 | `POST /api/import` |
| 400 | `no_header_found` | Could not detect a header row in the CSV | REQ-003 | `POST /api/import` |
| 400 | `no_valid_rows` | No valid data rows could be parsed from the CSV | REQ-005 | `POST /api/import` |
| 400 | `missing_owner_column` | CSV does not contain an Opportunity Owner column. Please select a seller manually. | REQ-004 | `POST /api/import` |
| 400 | `validation_error` | Title is required | REQ-011 | Task creation (Server Action) |
| 400 | `validation_error` | Title must be 500 characters or fewer | REQ-011 | Task creation (Server Action) |
| 400 | `validation_error` | Title cannot be blank | REQ-011 | Task creation (Server Action) |
| 400 | `validation_error` | Invalid status value | REQ-011 | Task creation/edit (Server Action) |
| 400 | `missing_parameter` | seller_id query parameter is required | REQ-015, REQ-016 | `GET /api/export/tasks`, `GET /api/export/opportunities` |
| 404 | `seller_not_found` | Seller not found | REQ-007 | `GET /api/export/tasks`, `GET /api/export/opportunities` |
| 404 | `opportunity_not_found` | Opportunity not found | REQ-010 | Opportunity detail page |
| 404 | `task_not_found` | Task not found | REQ-012, REQ-014 | Task edit/delete (Server Action) |
| 413 | `file_too_large` | File must be under 10MB | REQ-002 | `POST /api/import` |

<!-- NOTE: REQ-019 mentions a 429 status for rate limiting but no specific rate limit values are defined in the spec. Including for completeness per REQ-018. -->
| 429 | `rate_limited` | Too many requests. Please try again later. | REQ-018 | All `/api/*` routes |

#### Server Errors (5xx)

| HTTP Status | Error Code | Message | Source REQ | Endpoint(s) |
|-------------|-----------|---------|------------|-------------|
| 500 | `internal_error` | An unexpected error occurred | REQ-018 | All endpoints |
| 503 | `database_busy` | Database is busy. Please try again. | REQ-005 | `POST /api/import` |

#### Conflict / Integrity Errors

| HTTP Status | Error Code | Message | Source REQ | Endpoint(s) |
|-------------|-----------|---------|------------|-------------|
| 409 | `opportunity_has_tasks` | Cannot delete opportunity with existing tasks | NFR-005 | Opportunity deletion (if implemented) |

#### Success Response Shapes (Mutating Endpoints)

| Endpoint | Method | HTTP Status | Response Shape |
|----------|--------|-------------|----------------|
| `/api/import` | POST | 200 | `{"accounts": N, "opportunities": N, "sellers": N, "total_pipeline_value": N}` |
| Task creation | Server Action | N/A (revalidatePath) | Returns `Task` object or `ErrorResponse` |
| Task edit | Server Action | N/A (revalidatePath) | Returns updated `Task` object or `ErrorResponse` |
| Task deletion | Server Action | N/A (revalidatePath) | Returns `{"deleted": true}` or `ErrorResponse` (idempotent — REQ-014) |
| Task completion toggle | Server Action | N/A (revalidatePath) | Returns updated `Task` object or `ErrorResponse` |
| `/api/export/tasks` | GET | 200 | `text/csv` file download |
| `/api/export/opportunities` | GET | 200 | `text/csv` file download |