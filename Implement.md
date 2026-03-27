# Implement — Agent Runbook

> Auto-generated: 2026-03-23T22:15:06.352Z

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

## Code Quality Rules

- Use Tailwind CSS utility classes for all styling. **No inline styles.**
- Every interactive element needs hover/focus/active states
- Use project routing for navigation — no raw anchor tags for internal links
- Components organized per directory structure in CLAUDE.md
- Shared UI primitives (buttons, badges, inputs) must be reusable components, not copy-pasted

## Tech Stack

Next.js 14+ (App Router), better-sqlite3 (SQLite), PapaParse (CSV parsing), Zod (validation), Tailwind CSS 3+, json2csv (CSV export)

## Commands

```bash
npm install    # Install dependencies
npm run build  # Build project
npm run lint   # Check code quality
```
