# Component Inventory

## Layout Components

### SellerSelector
- **Location:** Top navigation (persistent on every page per REQ-007)
- **Props:** `sellers: Seller[]`, `currentSellerId: string`
- **States:** collapsed/expanded (dropdown)
- **Behavior:** Selecting a seller navigates to `/sellers/{id}` (Today dashboard). Current seller is visually indicated.
- **Accessibility:** `role="listbox"`, `aria-label="Select seller"`, `aria-activedescendant` for current selection. Keyboard navigable (arrow keys, Enter to select).

### AppNavigation
- **Location:** Top nav bar or sidebar
- **Props:** `currentSellerId: string`, `currentPath: string`
- **States:** N/A (stateless)
- **Links:** Today dashboard, Accounts, Import, Export
- **Accessibility:** `<nav aria-label="Main navigation">`, current page indicated with `aria-current="page"`.

---

## Page Components

### SellerGrid (`/sellers`)
- **Props:** `sellers: Seller[]`
- **States:** empty (no sellers — should not occur due to seeding)
- **Behavior:** Grid of seller cards; clicking navigates to `/sellers/{id}`.
- **Accessibility:** Cards are focusable, `role="link"`, keyboard Enter to navigate.

### TodayDashboard (`/sellers/[id]`) — REQ-006
- **Props:** `dashboard: Dashboard`
- **States:** loading, empty (no tasks/opportunities), populated
- **Sections:** OverdueTaskList, DueThisWeekTaskList, TopDealsList
- **Accessibility:** Each section has `<h2>` landmark. Empty states use `role="status"`.

### OverdueTaskList
- **Props:** `tasks: DashboardTask[]`
- **States:** empty ("No overdue tasks")
- **Behavior:** Tasks sorted by due_date ASC. Each row links to parent opportunity.
- **Accessibility:** `<table>` with `<caption>`. Rows are keyboard navigable.

### DueThisWeekTaskList
- **Props:** `tasks: DashboardTask[]`
- **States:** empty ("No tasks due this week")
- **Behavior:** Same as OverdueTaskList but for current week range.
- **Accessibility:** Same as OverdueTaskList.

### TopDealsList
- **Props:** `deals: DashboardDeal[]` (max 10)
- **States:** empty ("No opportunities imported yet")
- **Behavior:** Shows name, account, deal_size (formatted currency), stage (badge), close_date. Each row links to opportunity detail.
- **Accessibility:** `<table>` with column headers, `role="link"` on rows.

### AccountListView (`/sellers/[id]/accounts`) — REQ-008
- **Props:** `accounts: AccountSummary[]`
- **States:** loading, empty ("No accounts found. Import a CSV to get started.")
- **Behavior:** Sorted by total_deal_value DESC. Each row: name, opportunity count, total deal value. Click navigates to account detail.
- **Accessibility:** Sortable table, `aria-sort` on value column.

### OpportunityListView (`/sellers/[id]/accounts/[id]`) — REQ-009
- **Props:** `account: AccountDetail`
- **States:** loading, empty
- **Behavior:** Opportunities sorted by deal_size DESC (null → bottom), secondary sort close_date ASC. Each row: name, deal_size, stage badge, close_date, probability %, open task count.
- **Accessibility:** Table with sort indicators. Stage displayed as colored badge with `aria-label`.

### OpportunityDetailPage (`/opportunities/[id]`) — REQ-010
- **Props:** `opportunity: OpportunityDetail`
- **States:** loading, empty tasks
- **Sections:** OpportunityMetadata, TaskList, TaskCreateForm, (Week 2) TaskParseArea
- **Accessibility:** Landmark regions for metadata and task sections.

### OpportunityMetadata
- **Props:** `opportunity: OpportunityDetail` (excluding tasks)
- **States:** N/A
- **Behavior:** Renders all fields; empty fields show "—". Metadata JSON keys as additional rows.
- **Accessibility:** Definition list (`<dl>`) for field-value pairs.

### TaskList — REQ-010
- **Props:** `tasks: Task[]`
- **States:** empty ("No tasks yet. Add one below.")
- **Behavior:** Grouped by status (open → in_progress → completed). Completed tasks visually dimmed (opacity). Within group, sorted by due_date ASC.
- **Accessibility:** Status groups as `<section>` with `<h3>`. Completed tasks: `aria-label` includes "completed".

### TaskRow — REQ-011
- **Props:** `task: Task`, `onUpdate: (patch) => void`, `onDelete: (id) => void`
- **States:** viewing, editing (per field), saving, deleting
- **Behavior:** Click field → inline edit. Blur/Enter → save. Status toggle cycles open → in_progress → completed. Delete button shows confirmation dialog.
- **Accessibility:** Inline edit fields: `aria-label="Edit {field}"`. Status toggle: `role="button"`, `aria-label="Change status, currently {status}"`. Delete confirmation: `role="alertdialog"`.

### TaskCreateForm — REQ-011
- **Props:** `opportunityId: string`, `onCreated: (task) => void`
- **States:** idle, validating (title empty error), submitting
- **Fields:** title (required, `aria-required="true"`), owner (optional), due_date (optional, date picker)
- **Accessibility:** `<form aria-label="Create new task">`. Validation error linked via `aria-describedby`.

### TaskParseArea — REQ-015 (Week 2)
- **Props:** `opportunityId: string`, `onTasksSaved: (tasks) => void`
- **States:** idle, loading (CLI running), preview (editable table), error (fallback message)
- **Behavior:** Textarea input → "Parse Tasks" button → loading spinner → editable preview table → "Save Tasks" button.
- **Accessibility:** Loading: `aria-busy="true"`, `role="status"` for spinner. Preview table: editable cells with `aria-label`. Error message: `role="alert"`.

### ParsedTaskPreviewTable
- **Props:** `tasks: ParsedTaskPreview[]`, `onEdit: (index, field, value) => void`, `onSave: () => void`
- **States:** editing, saving
- **Behavior:** Editable table of parsed tasks. User can modify any field before saving.
- **Accessibility:** Editable cells as `<input>` within table cells.

---

## Import Wizard Components — REQ-002, REQ-003

### ImportWizard (`/sellers/[id]/import`)
- **Props:** `sellerId: string`
- **States:** step1 (file drop), step2 (column mappings), step3 (preview), step4 (confirm/importing/done)
- **Accessibility:** `role="group"`, `aria-label="Import wizard"`. Step indicator with `aria-current="step"`.

### FileDropZone (Step 1)
- **Props:** `onFileSelected: (file) => void`
- **States:** idle, drag-over, error (file too large, wrong type)
- **Behavior:** Drag-and-drop or file picker. Accepts only `.csv`. Rejects > 10MB before upload.
- **Accessibility:** `role="button"`, `aria-label="Upload CSV file, drag and drop or click to browse"`. Error: `role="alert"`.

### ColumnMappingTable (Step 2)
- **Props:** `mappings: ColumnMapping[]`, `onMappingChange: (index, newMapping) => void`
- **States:** N/A
- **Behavior:** Shows each CSV header → mapped field. Fuzzy matches flagged with "Did you mean...?" badge. User can override mappings via dropdown.
- **Accessibility:** Table with `aria-label` per row. Fuzzy match warnings: `role="status"`.

### DataPreviewTable (Step 3)
- **Props:** `rows: object[]` (max 5), `mappedHeaders: string[]`
- **States:** N/A
- **Behavior:** Read-only table of first 5 parsed rows with mapped field names as headers.
- **Accessibility:** `<table>` with `<caption>"Preview of first 5 rows"`.

### ImportConfirmButton (Step 4)
- **Props:** `onConfirm: () => void`, `isLoading: boolean`
- **States:** idle, loading (importing), disabled
- **Accessibility:** `aria-busy` during import. Disabled state: `aria-disabled="true"`.

### ImportSummaryDisplay — REQ-005
- **Props:** `summary: ImportSummary`
- **States:** success (with/without errors), all-errors
- **Behavior:** Shows counts, total deal value (formatted currency), error rows if any.
- **Accessibility:** Summary as `role="status"`. Errors as `<ul>` with `role="alert"` if all rows failed.

---

## Export Components — REQ-013, REQ-014

### ExportPage (`/sellers/[id]/export`)
- **Props:** `sellerId: string`, `sellerName: string`
- **States:** idle, downloading
- **Behavior:** Two export buttons: "Export Tasks" and "Export Opportunities". Triggers CSV download.
- **Accessibility:** Buttons with `aria-label` describing download content.

---

## Shared UI Components

### CurrencyDisplay
- **Props:** `value: number | null`, `showSymbol?: boolean`
- **Behavior:** Formats number as "$47,234,500" or plain number for CSV.
- **Accessibility:** `aria-label` includes full number for screen readers.

### StageBadge
- **Props:** `stage: string | null`
- **Behavior:** Colored badge/chip for opportunity stage.
- **Accessibility:** `aria-label="Stage: {stage}"`.

### EmptyState
- **Props:** `message: string`, `actionLabel?: string`, `actionHref?: string`
- **Behavior:** Displays message with optional CTA link.
- **Accessibility:** `role="status"`.

### ConfirmDialog
- **Props:** `title: string`, `message: string`, `onConfirm: () => void`, `onCancel: () => void`
- **Behavior:** Modal dialog for destructive actions (task delete).
- **Accessibility:** `role="alertdialog"`, `aria-modal="true"`, focus trapped within dialog, Escape to cancel.

### DateDisplay
- **Props:** `date: string | null`, `format?: string`
- **Behavior:** Renders ISO date in human-readable format. Null → "—".
- **Accessibility:** `<time datetime="{iso}">`.