# CLAUDE.md — Sales Task Management Tool

## Project Overview
Internal sales task management tool. Ingests Salesforce CSV exports, displays value-sorted deal dashboard, and provides lightweight task CRUD. Single-team, single-deployment on Replit.

## Tech Stack
- **Runtime:** Node.js
- **Frontend:** (TBD — likely React or vanilla JS)
- **Backend:** Express.js
- **Database:** SQLite with WAL mode (`better-sqlite3` or `sql.js` fallback)
- **CSV Parsing:** Papa Parse
- **NLP (v2):** Claude CLI subprocess
- **Deployment:** Replit (private)

## Directory Structure
```
src/
  server/        # Express API routes and middleware
  db/            # SQLite schema, migrations, queries
  csv/           # CSV parsing, column mapping, import logic
  dashboard/     # Dashboard data aggregation
  tasks/         # Task CRUD operations
  export/        # CSV export with formula injection prevention
public/          # Static frontend assets
sample-data/     # Sample Salesforce CSV exports
```

## Key Commands
```bash
npm install          # Install dependencies
npm run dev          # Start dev server
npm run build        # Build for production
npm start            # Start production server
npm test             # Run tests
npm run lint         # Lint and type-check
```

## Code Conventions
- TypeScript strict mode
- SQLite WAL mode for concurrent reads
- All CSV exports must sanitize against formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)
- Salesforce Opportunity ID is the preferred dedup key; fall back to name-based matching
- Date logic uses server timezone (US Eastern assumed)

## Architecture Summary
CSV Import → Papa Parse → Column Mapper → SQLite (sellers, accounts, opportunities, tasks)
Dashboard reads SQLite, sorts by deal value. Task CRUD is direct DB operations.
Data model: Seller → Account → Opportunity → Task (strict hierarchy).
No auth layer. No real-time sync. No external API calls (v1).