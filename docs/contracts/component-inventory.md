## Component Inventory

### Layout Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `RootLayout` | `children: ReactNode` | — | Semantic `<html>`, `<body>` | NFR-004 |
| `NavBar` | `sellers: Seller[]`, `selectedSellerId: string \| null` | dropdown open/closed | `<nav>` landmark, `aria-label="Main navigation"`, dropdown uses `role="listbox"` with `aria-activedescendant` | REQ-007 |
| `SellerDropdown` | `sellers: Seller[]`, `selectedId: string \| null`, `onChange: (id: string) => void` | open/closed, highlighted option | `role="listbox"`, `aria-expanded`, keyboard nav (↑↓ Enter Escape) | REQ-007 |

### Page Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `TodayDashboard` | `sellerId: string` | loading, loaded, empty | `<main>` landmark, section headings `<h2>` for Overdue / This Week / Top Deals | REQ-008, US-2 |
| `OpportunityListPage` | `sellerId: string`, `page?: number` | loading, loaded, empty, paginating | `<table>` with `<caption>`, sortable column headers (deal_size default) | REQ-009 |
| `OpportunityDetailPage` | `opportunityId: string` | loading, loaded, not_found | `<article>` for metadata, `<section>` for task list | REQ-010 |
| `ImportPage` | — | idle, uploading, previewing, confirming, success, error | `aria-live="polite"` for status messages | REQ-002, REQ-006, US-1 |
| `NotFoundPage` | — | — | `role="alert"`, link back to dashboard | REQ-010 (edge case) |

### Import Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `CSVUploadForm` | `onUpload: (file: File) => void` | idle, dragging, validating, error | `<input type="file" accept=".csv">`, `aria-describedby` for error, drag-drop zone with `role="button"` | REQ-002 |
| `ImportSummary` | `summary: ImportSummaryResponse`, `onConfirm: () => void`, `onCancel: () => void` | previewing | Summary table with `<caption>`, Confirm/Cancel buttons clearly labeled | REQ-006 |

### Dashboard Sections

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `OverdueTasksSection` | `tasks: OverdueTask[]` | has_tasks, empty | Red styling via `aria-label="Overdue tasks"`, `role="alert"` if count > 0, days overdue in text | REQ-008 |
| `ThisWeekTasksSection` | `tasks: WeekTask[]` | has_tasks, empty | `aria-label="Tasks due this week"` | REQ-008 |
| `TopDealsSection` | `opportunities: Opportunity[]` | has_deals, empty | `<table>` with `<caption>`, links to detail pages | REQ-008 |
| `EmptyDashboard` | `type: "no_tasks" \| "no_opportunities"` | — | Descriptive message with link to import page | REQ-008 (edge cases) |

### Opportunity Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `OpportunityTable` | `opportunities: Opportunity[]`, `page: number` | loaded, empty | `<table>` with `scope="col"` headers, `aria-sort="descending"` on deal_size | REQ-009 |
| `OpportunityRow` | `opportunity: Opportunity` | default, hover | Clickable row: `role="link"` or wrapped `<a>`, null fields display "—" | REQ-009 |
| `OpportunityMetadata` | `opportunity: Opportunity` | — | Definition list `<dl>` for field-value pairs, null fields show "—" | REQ-010 |
| `PaginationControls` | `currentPage: number`, `hasMore: boolean`, `onLoadMore: () => void` | idle, loading | `aria-label="Pagination"`, disabled state for button | REQ-009 (100+ edge case) |

### Task Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `TaskList` | `tasks: Task[]`, `opportunityId: string` | has_tasks, empty | `<ul role="list">`, sorted: open → in_progress → completed | REQ-010 |
| `TaskItem` | `task: Task` | viewing, editing, saving, error | Completed: `aria-label="Completed task"`, strikethrough via CSS + `<del>` | REQ-012, REQ-013 |
| `TaskCreateForm` | `opportunityId: string` | idle, validating, submitting, error | Required field: `aria-required="true"`, inline error: `aria-describedby` | REQ-011 |
| `InlineEditField` | `value: string`, `fieldName: string`, `onSave: (val: string) => void` | viewing, editing, saving, error | Focus trap on edit, `aria-label` describes editable field, Escape to cancel | REQ-012 |
| `StatusDropdown` | `status: TaskStatus`, `onChange: (status: TaskStatus) => void` | open/closed | `<select>` or custom with `role="listbox"`, `aria-label="Task status"` | REQ-012, REQ-013 |
| `CompletionToggle` | `completed: boolean`, `onToggle: () => void` | checked/unchecked, debouncing | `<input type="checkbox">` with `aria-label="Mark task as completed"` | REQ-013 |
| `DeleteTaskButton` | `taskId: string`, `taskTitle: string`, `onDelete: () => void` | idle, confirming, deleting | `aria-label="Delete task"`, confirmation dialog uses `role="alertdialog"` | REQ-014 |
| `ConfirmDialog` | `title: string`, `message: string`, `onConfirm: () => void`, `onCancel: () => void` | open/closed | `role="alertdialog"`, `aria-modal="true"`, focus trapped, Escape to cancel | REQ-014 |

### Export Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `ExportButtons` | `sellerId: string` | idle, downloading | Two buttons: "Export Tasks" + "Export Opportunities", `aria-label` on each | REQ-015, REQ-016, US-6 |

### Shared / Utility Components

| Component | Props | States | Accessibility | Source REQ |
|-----------|-------|--------|---------------|------------|
| `CurrencyDisplay` | `value: number \| null` | — | Null → "—"; otherwise "$X,XXX" formatted | REQ-009, REQ-010 |
| `DateDisplay` | `value: string \| null` | — | Null → "—"; otherwise locale-formatted date | REQ-010 |
| `NullPlaceholder` | — | — | Renders "—" with `aria-label="No value"` | Multiple REQs |
| `InlineError` | `message: string` | visible/hidden | `role="alert"`, `aria-live="assertive"` | REQ-011, REQ-012 |