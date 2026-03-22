# Prompt — Frozen Spec for Agent Consumption

> Auto-generated: 2026-03-19T18:40:38.123Z

## Goals

1. **Deal prioritization is invisible.** Salesforce's default views don't surface deals sorted by value. Sellers waste time navigating instead of focusing on their highest-value opportunities.
2. **Task creation is tedious.** Salesforce's multi-field task form discourages sellers from logging action items. Tasks end up in notes, email, or memory — leading to dropped follow-ups on high-value deals.

This tool ingests Salesforce CSV exports, displays a value-sorted deal dashboard, and provides lightweight task management (manual CRUD in v1, natural language parsing in v2) so sellers spend less time on admin and more time closing deals.
**What this tool is NOT:** a Salesforce replacement, a real-time CRM sync, or a multi-tenant SaaS platform. It is a single-team internal tool deployed on Replit.

---

### Success Metrics

| Metric | Target (30 days post-launch) | Measurement |
|--------|------------------------------|-------------|
| Weekly active sellers | 3 of 4 sellers use the tool at least once per week | Server access logs |
| Tasks created per seller per week | ≥ 3 tasks per active seller | Database query |
| CSV re-imports per seller per month | ≥ 2 (indicates ongoing use, not one-time curiosity) | Import log table |
| Task completion rate | ≥ 40% of created tasks marked completed within 14 days | Database query |
| **Kill criterion** | If fewer than 2 sellers use the tool weekly after 30 days, stop investing | — |

---

## Non-Goals

(Not specified in SPEC.md)

## Hard Constraints

## Deliverables

- `tasks/TASK-AI-INTEGRATION-AND-API-001-canonical-error-shape.md`
- `tasks/TASK-AI-INTEGRATION-AND-API-002-rate-limiting-middleware.md`
- `tasks/TASK-AI-INTEGRATION-AND-API-003-security-headers-csp.md`
- `tasks/TASK-AI-INTEGRATION-AND-API-004-claude-cli-service.md`
- `tasks/TASK-AI-INTEGRATION-AND-API-005-task-parsing-api-route.md`
- `tasks/TASK-AI-INTEGRATION-AND-API-006-task-parsing-preview-ui.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-001-csv-parsing-engine.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-002-csv-upload-validation.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-003-import-wizard-ui.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-004-account-opportunity-upsert.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-005-import-summary-display.md`
- `tasks/TASK-CSV-IMPORT-EXPORT-006-csv-export.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-001-task-data-access-layer.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-002-opportunity-detail-page.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-003-task-creation-form.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-004-inline-task-editing.md`
- `tasks/TASK-OPPORTUNITY-TASK-MANAGEMENT-005-task-deletion.md`
- `tasks/TASK-SELLER-DASHBOARD-001-seller-data-layer.md`
- `tasks/TASK-SELLER-DASHBOARD-002-seller-selector-navigation.md`
- `tasks/TASK-SELLER-DASHBOARD-003-today-dashboard.md`
- `tasks/TASK-SELLER-DASHBOARD-004-account-list-view.md`
- `tasks/TASK-SELLER-DASHBOARD-005-opportunity-list-view.md`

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
