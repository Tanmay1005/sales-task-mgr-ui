# Implement — Agent Runbook

> Auto-generated: 2026-03-19T18:40:38.125Z

## Source of Truth

- `Prompt.md` — frozen requirements (read at session start)
- `Plan.md` — milestone execution plan (follow sequentially)
- `Documentation.md` — status log (update as you work)
- `SPEC.md` — full requirements reference
- `CLAUDE.md` — project conventions and tech stack

## Operating Rules

1. Read `Prompt.md` at the start of every session
2. Follow `Plan.md` milestones in order — never skip ahead
3. Update `Documentation.md` after completing each task
4. Run tests after every code change
5. Stop and report if a task fails 3 times consecutively
6. Do not refactor code outside the current task scope
7. Commit after each completed task with a descriptive message

## Tech Stack

- **Runtime:** Node.js
- **Frontend:** (TBD — likely React or vanilla JS)
- **Backend:** Express.js
- **Database:** SQLite with WAL mode (`better-sqlite3` or `sql.js` fallback)
- **CSV Parsing:** Papa Parse
- **NLP (v2):** Claude CLI subprocess
- **Deployment:** Replit (private)

## Commands

```bash
npm install    # Install dependencies
npm run build  # Build project
npm test       # Run tests
npm run lint   # Check code quality
```
