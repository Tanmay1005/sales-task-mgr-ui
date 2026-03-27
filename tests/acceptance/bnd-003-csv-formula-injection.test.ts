import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * BND-003: CSV export prevents formula injection in cell values
 *
 * Verifies that values starting with =, +, -, @, tab, or carriage return
 * are prefixed with a single quote in exported CSV. Also validates RFC 4180
 * quoting for commas, null fields as empty strings, and deal size as raw number.
 *
 * Dependencies: E2E-009 (CSV export endpoints functional)
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

interface Seller {
  id: string;
  name: string;
}

interface Opportunity {
  id: string;
  name: string;
  deal_size: number;
  account_id: string;
  stage: string;
}

interface Task {
  id: string;
  title: string;
  opportunity_id: string;
}

let seller: Seller;
let opportunity: Opportunity;
let createdTaskIds: string[] = [];
let exportResponse: Response;
let exportText: string;
let exportRows: string[][];
let exportHeaders: string[];

/** Dangerous title values that must be prefixed with single quote */
const DANGEROUS_TITLES = [
  { label: '=SUM(A1:A10)', value: '=SUM(A1:A10)', prefix: '=' },
  { label: '+cmd|open', value: '+cmd|open', prefix: '+' },
  { label: '-system()', value: '-system()', prefix: '-' },
  { label: '@import', value: '@import', prefix: '@' },
  { label: 'tab-prefixed', value: '\tmalicious', prefix: '\t' },
  { label: 'cr-prefixed', value: '\rmalicious', prefix: '\r' },
];

const COMMA_TITLE = 'Follow up, send email';

/**
 * Parse CSV text into rows of fields, handling RFC 4180 quoted values.
 * Returns raw field values (after removing enclosing double quotes).
 */
function parseCSV(text: string): string[][] {
  const lines = text.trim().split('\n');
  return lines.map((line) => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          fields.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
    }
    fields.push(current);
    return fields;
  });
}

/**
 * Parse CSV preserving raw field text (including surrounding quotes)
 * so we can verify RFC 4180 quoting on the wire.
 */
function parseCSVRaw(text: string): string[][] {
  const lines = text.trim().split('\n');
  return lines.map((line) => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '""';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
          current += '"';
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
          current += '"';
        } else if (ch === ',') {
          fields.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
    }
    fields.push(current);
    return fields;
  });
}

describe('BND-003: CSV export prevents formula injection in cell values', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }
  });

  describe('Setup: Import CSV and create tasks with dangerous values', () => {
    beforeAll(async () => {
      // Import CSV if no sellers exist (E2E-009 / E2E-001 dependency)
      const sellersCheck = await fetch(`${BASE_URL}/api/sellers`);
      const existingSellers: Seller[] = await sellersCheck.json();

      if (existingSellers.length === 0) {
        expect(
          fs.existsSync(SAMPLE_CSV_PATH),
          `Sample CSV not found at ${SAMPLE_CSV_PATH}`
        ).toBe(true);

        const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
        const formData = new FormData();
        formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

        const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
          method: 'POST',
          body: formData,
        });
        expect(previewResponse.status).toBe(200);

        const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        expect(confirmResponse.status).toBe(200);
      }

      // Get sellers and pick the first
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: Seller[] = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      const sorted = [...sellers].sort((a, b) => a.name.localeCompare(b.name));
      seller = sorted[0];

      // Get opportunities for this seller
      const oppsResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}`
      );
      expect(oppsResponse.ok).toBe(true);
      const opportunities: Opportunity[] = await oppsResponse.json();
      expect(opportunities.length).toBeGreaterThanOrEqual(1);
      opportunity = opportunities[0];

      // Create tasks with dangerous title values
      for (const dt of DANGEROUS_TITLES) {
        const resp = await fetch(`${BASE_URL}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: dt.value,
            owner: 'BND-003 Tester',
            due_date: '2026-06-01',
            status: 'open',
            opportunity_id: opportunity.id,
          }),
        });
        expect(resp.ok, `Failed to create task with title: ${dt.label}`).toBe(true);
        const task: Task = await resp.json();
        createdTaskIds.push(task.id);
      }

      // Create task with comma in title (RFC 4180 quoting test)
      const commaResp = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: COMMA_TITLE,
          owner: 'BND-003 Tester',
          due_date: '2026-06-01',
          status: 'open',
          opportunity_id: opportunity.id,
        }),
      });
      expect(commaResp.ok).toBe(true);
      const commaTask: Task = await commaResp.json();
      createdTaskIds.push(commaTask.id);

      // Create task with null due_date
      const nullResp = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'BND-003 Null Date Task',
          owner: null,
          due_date: null,
          status: 'open',
          opportunity_id: opportunity.id,
        }),
      });
      expect(nullResp.ok).toBe(true);
      const nullTask: Task = await nullResp.json();
      createdTaskIds.push(nullTask.id);

      // Export tasks CSV
      exportResponse = await fetch(
        `${BASE_URL}/api/export/tasks?seller_id=${seller.id}`
      );
      exportText = await exportResponse.text();
      exportRows = parseCSV(exportText);
      exportHeaders = exportRows[0] || [];
    });

    it('seller and opportunity are available for testing', () => {
      expect(seller).toHaveProperty('id');
      expect(opportunity).toHaveProperty('id');
    });

    it('export response is successful', () => {
      expect(exportResponse.ok).toBe(true);
    });
  });

  describe('Formula injection prevention', () => {
    let titleIdx: number;
    let dataRows: string[][];
    let rawRows: string[][];

    beforeAll(() => {
      titleIdx = exportHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'task title'
      );
      dataRows = exportRows.slice(1);
      rawRows = parseCSVRaw(exportText).slice(1);
    });

    it('Task Title column exists in export', () => {
      expect(titleIdx).toBeGreaterThanOrEqual(0);
    });

    it("task title '=SUM(A1:A10)' is exported with a leading single quote prefix", () => {
      const row = dataRows.find((r) => r[titleIdx]?.includes('=SUM(A1:A10)'));
      expect(row, 'Row with =SUM(A1:A10) not found in export').toBeTruthy();
      const val = row![titleIdx];
      expect(val.startsWith("'"), `Expected leading single quote, got: "${val}"`).toBe(true);
      expect(val).toBe("'=SUM(A1:A10)");
    });

    it("task title '+cmd|open' is exported with a leading single quote prefix", () => {
      const row = dataRows.find((r) => r[titleIdx]?.includes('+cmd|open'));
      expect(row, 'Row with +cmd|open not found in export').toBeTruthy();
      const val = row![titleIdx];
      expect(val.startsWith("'"), `Expected leading single quote, got: "${val}"`).toBe(true);
    });

    it("task title '-system()' is exported with a leading single quote prefix", () => {
      const row = dataRows.find((r) => r[titleIdx]?.includes('-system()'));
      expect(row, 'Row with -system() not found in export').toBeTruthy();
      const val = row![titleIdx];
      expect(val.startsWith("'"), `Expected leading single quote, got: "${val}"`).toBe(true);
    });

    it("task title '@import' is exported with a leading single quote prefix", () => {
      const row = dataRows.find((r) => r[titleIdx]?.includes('@import'));
      expect(row, 'Row with @import not found in export').toBeTruthy();
      const val = row![titleIdx];
      expect(val.startsWith("'"), `Expected leading single quote, got: "${val}"`).toBe(true);
    });

    it('task title starting with tab is exported with a leading single quote prefix', () => {
      // The tab-prefixed value should appear as \'\tmalicious after sanitization
      const row = dataRows.find((r) => r[titleIdx]?.includes('malicious') && r[titleIdx]?.includes("'"));
      expect(row, 'Row with tab-prefixed title not found in export').toBeTruthy();
      const val = row![titleIdx];
      // Should start with single quote (the sanitization prefix)
      expect(val.startsWith("'"), `Expected leading single quote for tab-prefixed value, got: "${val}"`).toBe(true);
    });

    it('task title starting with carriage return is exported with a leading single quote prefix', () => {
      // The CR-prefixed value should be sanitized with a leading single quote
      // Look for any row containing 'malicious' that is not the tab one
      const allMalicious = dataRows.filter((r) => r[titleIdx]?.includes('malicious'));
      // We expect at least 2 (tab + cr)
      expect(allMalicious.length).toBeGreaterThanOrEqual(2);
      // All should be prefixed with single quote
      for (const row of allMalicious) {
        const val = row[titleIdx];
        expect(val.startsWith("'"), `Expected leading single quote, got: "${val}"`).toBe(true);
      }
    });
  });

  describe('RFC 4180 quoting', () => {
    it("task title 'Follow up, send email' is properly quoted per RFC 4180 (enclosed in double quotes)", () => {
      // Check the raw CSV text for this value — it must be enclosed in double quotes
      // since it contains a comma
      const rawLines = exportText.trim().split('\n');
      const matchingLine = rawLines.find((line) => line.includes('Follow up') && line.includes('send email'));
      expect(matchingLine, 'Line with comma title not found in raw CSV').toBeTruthy();

      // The field containing the comma must be enclosed in double quotes per RFC 4180
      // Look for the pattern: "Follow up, send email" or "'Follow up, send email"
      expect(
        matchingLine!.includes('"Follow up, send email"') ||
        matchingLine!.includes("\"'Follow up, send email\""),
        `Comma-containing title should be enclosed in double quotes. Line: ${matchingLine}`
      ).toBe(true);
    });
  });

  describe('Null field handling', () => {
    it('null fields are exported as empty strings, not the literal "null"', () => {
      const dataRows = exportRows.slice(1);
      // Find our null-date task
      const titleIdx = exportHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'task title'
      );
      const nullRow = dataRows.find((r) => r[titleIdx]?.includes('BND-003 Null Date Task'));
      expect(nullRow, 'Row with null date task not found').toBeTruthy();

      // Check all fields — none should contain the literal string "null"
      for (const field of nullRow!) {
        expect(field.trim().toLowerCase()).not.toBe('null');
        expect(field.trim().toLowerCase()).not.toBe('undefined');
      }

      // Specifically verify the Due Date and Owner fields are empty strings
      const dueDateIdx = exportHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'due date'
      );
      const ownerIdx = exportHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'owner'
      );

      if (dueDateIdx >= 0) {
        expect(nullRow![dueDateIdx].trim()).toBe('');
      }
      if (ownerIdx >= 0) {
        expect(nullRow![ownerIdx].trim()).toBe('');
      }
    });
  });

  describe('Deal size formatting', () => {
    it('deal size is exported as a raw number without currency formatting', () => {
      const dealSizeIdx = exportHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'deal size'
      );
      expect(dealSizeIdx).toBeGreaterThanOrEqual(0);

      const dataRows = exportRows.slice(1);
      for (const row of dataRows) {
        const dealSize = row[dealSizeIdx]?.trim();
        if (dealSize && dealSize !== '') {
          // Must not contain $ or commas
          expect(dealSize).not.toContain('$');
          // Must be parseable as a number
          expect(Number.isNaN(Number(dealSize))).toBe(false);
        }
      }
    });
  });
});
