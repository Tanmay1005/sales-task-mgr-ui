# Sales Task Management Tool

## Tech Stack
Next.js 14+ (App Router), better-sqlite3 (SQLite), PapaParse (CSV parsing), Zod (validation), Tailwind CSS 3+, json2csv (CSV export)

## Directory Structure
```
app/                  # Next.js App Router pages and layouts
  api/                # API route handlers
  (dashboard)/        # Dashboard and seller views
components/           # Shared React components
lib/                  # Database access, CSV parsing, validation schemas
hooks/                # Custom React hooks
public/               # Static assets
data/                 # SQLite database (sales-tasks.db)
docs/                 # Documentation (metrics-queries.sql)
```

## Key Commands
```bash
npm install           # Install dependencies
npm run dev           # Start dev server
npm run build         # Production build
npm run lint          # Run linter
npm start             # Start production server
```

## App Architecture
- **Routing:** Next.js App Router with file-based routing
- **Layout:** Single shared layout with seller selector persisted in localStorage
- **Data flow:** Server-confirmed mutations only — no optimistic UI updates
- **Database:** Single SQLite file (`./data/sales-tasks.db`), `CREATE TABLE IF NOT EXISTS` (no migration framework), no seed data — starts empty
- **First run:** Empty state with import CTA; sellers created from CSV import
- **API:** Next.js API routes for all data mutations and queries
- **State:** Server state via fetch; seller selection in localStorage

## Code Conventions
- Use Tailwind CSS utility classes for all styling. No inline styles.
- Components in `components/` as PascalCase files (e.g., `TaskList.tsx`)
- Pages and layouts in `app/` following Next.js App Router conventions
- Lib modules in `lib/` as camelCase files (e.g., `csvParser.ts`)
- Validate all inputs with Zod schemas
- Display null/empty fields as "—"
- Sanitize CSV exports against formula injection (prefix `=`, `+`, `-`, `@` cells)
- Use TypeScript strict mode throughout
- Server-side structured logging (JSON format)