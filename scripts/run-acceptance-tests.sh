#!/usr/bin/env bash
# =============================================================================
# Run acceptance tests against a live dev server
# =============================================================================
#
# Usage:
#   ./scripts/run-acceptance-tests.sh                    # run all tests
#   TEST_FILES="path/to/test1.ts path/to/test2.ts" \    # run specific tests
#     ./scripts/run-acceptance-tests.sh
#   PORT=3001 ./scripts/run-acceptance-tests.sh          # custom port
#
# Env vars:
#   TEST_FILES  — space-separated list of test file paths (default: all in tests/acceptance/)
#   PORT        — dev server port (default: 3000)
#
# This script handles the full lifecycle:
#   1. Kills any existing process on the port
#   2. Cleans the database for fresh state
#   3. Starts the dev server
#   4. Waits for server readiness
#   5. Runs vitest against specified (or all) test files
#   6. Kills the dev server on exit
#   7. Returns vitest exit code
#
# =============================================================================

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ACCEPTANCE_TEST_DIR="$PROJECT_DIR/tests/acceptance"
PORT="${PORT:-3000}"
DEV_SERVER_PID=""

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

cleanup() {
  if [[ -n "$DEV_SERVER_PID" ]]; then
    kill "$DEV_SERVER_PID" 2>/dev/null || true
    wait "$DEV_SERVER_PID" 2>/dev/null || true
  fi
  lsof -ti:"$PORT" 2>/dev/null | xargs kill 2>/dev/null || true
}

trap cleanup EXIT

wait_for_server() {
  local max_wait=30
  local waited=0
  while [[ $waited -lt $max_wait ]]; do
    if curl -s "http://localhost:${PORT}/api/health" > /dev/null 2>&1; then
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
  done
  echo "ERROR: Dev server did not start within ${max_wait}s"
  return 1
}

# ---------------------------------------------------------------------------
# Validate
# ---------------------------------------------------------------------------

if [[ ! -d "$ACCEPTANCE_TEST_DIR" ]]; then
  echo "ERROR: Acceptance test directory not found: $ACCEPTANCE_TEST_DIR"
  exit 1
fi

# ---------------------------------------------------------------------------
# Start dev server
# ---------------------------------------------------------------------------

lsof -ti:"$PORT" 2>/dev/null | xargs kill 2>/dev/null || true
sleep 1

# Clean database for fresh test run
rm -f "$PROJECT_DIR/data/sales-tasks.db"

echo "Starting dev server on port $PORT..."
cd "$PROJECT_DIR"
npm run dev -- --port "$PORT" > /dev/null 2>&1 &
DEV_SERVER_PID=$!

if ! wait_for_server; then
  echo "Dev server failed to start."
  exit 1
fi
echo "Dev server ready (PID $DEV_SERVER_PID)."

# ---------------------------------------------------------------------------
# Determine which tests to run
# ---------------------------------------------------------------------------

if [[ -n "${TEST_FILES:-}" ]]; then
  # Incremental mode: run only specified test files
  TEST_TARGET="$TEST_FILES"
  echo "Running incremental tests: $(echo "$TEST_FILES" | wc -w | tr -d ' ') file(s)"
else
  # Full suite mode: run everything in tests/acceptance/
  TEST_TARGET="$ACCEPTANCE_TEST_DIR"
  echo "Running full acceptance suite..."
fi

# ---------------------------------------------------------------------------
# Run tests
# ---------------------------------------------------------------------------

BASE_URL="http://localhost:${PORT}" npx vitest run $TEST_TARGET --reporter=verbose 2>&1
TEST_EXIT=$?

echo ""
if [[ $TEST_EXIT -eq 0 ]]; then
  echo "ALL TESTS PASSED"
else
  echo "SOME TESTS FAILED (exit $TEST_EXIT)"
fi

exit $TEST_EXIT
