# Sales Task Management Tool

Internal sales task management tool that ingests Salesforce CSV exports, displays a value-sorted deal dashboard, and provides lightweight task CRUD.

> This application is being built by [Claude Code](https://docs.anthropic.com/en/docs/claude-code) using multi-agent flows (Claude Flow teams).

## Tech Stack

- **Runtime:** Node.js + TypeScript (strict mode)
- **Frontend:** TBD (React or vanilla JS)
- **Backend:** Express.js
- **Database:** SQLite with WAL mode
- **CSV Parsing:** Papa Parse
- **Deployment:** Replit (private)

## Architecture

```
CSV Import → Papa Parse → Column Mapper → SQLite
```

**Data model:** Seller → Account → Opportunity → Task (strict hierarchy)

Dashboard reads SQLite and sorts by deal value. Task CRUD operates directly on the database.

## Getting Started

```bash
npm install          # Install dependencies
npm run dev          # Start dev server
npm test             # Run tests
```

## Project Structure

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
