# Prompt — Frozen Spec for Agent Consumption

> Auto-generated: 2026-03-23T22:15:06.351Z

## Goals

Retail CPG sellers receive Salesforce pipeline data as CSV exports but lack a lightweight tool to organize deals by value and track deal-closing tasks against each opportunity. Today, sellers manually process CSV exports in spreadsheets, losing task context across sessions and lacking a prioritized view of their highest-value deals. This tool provides a single-screen "Today" dashboard that auto-prioritizes by deal value and due date, with manual task CRUD against each opportunity — replacing the spreadsheet workflow for 4 sellers managing ~107 opportunities (~$47M pipeline).

**Core bet:** Sellers will adopt a purpose-built task tracker over spreadsheets if it (a) imports their existing Salesforce CSV with one click and (b) surfaces a prioritized daily view they'd otherwise build manually.

**What this is NOT:** This is not a Salesforce replacement, a CRM, or a multi-tenant SaaS product. It is a single-team internal tool with no authentication, no real-time Salesforce sync, and no mobile requirement.

---

### Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Weekly active sellers | 3 of 4 sellers use the tool at least once per week within 4 weeks of launch | `page_views` table with seller_id + timestamp |
| Task creation rate | ≥10 tasks created per seller per week after week 2 | COUNT on tasks table grouped by seller per week |
| Import success rate | ≥95% of CSV uploads complete without error | Log import attempts and outcomes |
| Time to first task | <5 minutes from CSV upload to first task created | Timestamp delta between import and first task creation |
| Abandonment signal | If <2 sellers use the tool weekly after 4 weeks, stop investing | Weekly query on page_views |

**Measurement method:** All metrics are measured via manual SQL queries run against the SQLite database file (`./data/sales-tasks.db`) by the product owner. No built-in dashboard or scheduled reporting in v1. Sample queries should be documented in a `docs/metrics-queries.sql` file during implementation.

---

## Non-Goals

(Not specified in SPEC.md)

## Hard Constraints

## Deliverables

- `tasks/TASK-000-project-scaffolding.md`
- `tasks/TASK-007-integration-smoke-test.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-003-seller-detection-upsert.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-004-import-wizard-ui.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-005-csv-export.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-completion-toggle.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-006-task-deletion.md`
- `tasks/TASK-SELLER-DASHBOARD-001-seller-data-layer.md`
- `tasks/TASK-SELLER-DASHBOARD-002-seller-selector-navigation.md`
- `tasks/TASK-SELLER-DASHBOARD-003-today-dashboard.md`
- `tasks/TASK-SELLER-DASHBOARD-004-opportunity-list-view.md`
- `tasks/TASK-SELLER-DASHBOARD-index.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-001-database-initialization.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-002-structured-logging.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-003-canonical-error-shape.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-004-middleware-cors-bodysize-csp.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-005-health-check-endpoint.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-006-page-view-tracking.md`
- `tasks/TASK-SERVER-INFRASTRUCTURE-007-frontend-baseline-configuration.md`

## Done When

- All acceptance criteria in task briefs are met
- All tests pass
- API shapes match `contracts/openapi-partial.yaml`
- DB schema matches `contracts/schema-stubs.sql`

## Contract References

- `contracts/openapi-partial.yaml`
- `contracts/schema-stubs.sql`
- `contracts/error-catalog.md`
- `contracts/events.json`
