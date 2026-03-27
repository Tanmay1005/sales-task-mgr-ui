import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-009: Export tasks and opportunities as CSV files for selected seller
 *
 * Verifies CSV export endpoints produce correct column structure, sorting,
 * content formatting, and browser-downloadable responses.
 *
 * Dependencies: E2E-001 (CSV import), E2E-004 (task creation)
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

let seller: Seller;
let sellers: Seller[];
let tasksExportResponse: Response;
let tasksExportText: string;
let tasksRows: string[][];
let tasksHeaders: string[];
let oppsExportResponse: Response;
let oppsExportText: string;
let oppsRows: string[][];
let oppsHeaders: string[];

/** Parse CSV text into rows of fields, handling quoted values with commas */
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

describe('E2E-009: Export tasks and opportunities as CSV files for selected seller', () => {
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

  describe('Setup: Import CSV and create tasks if needed', () => {
    beforeAll(async () => {
      // Import CSV if not already done (E2E-001 dependency)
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

      // Get sellers and pick the first alphabetically
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      sellers = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      const sorted = [...sellers].sort((a, b) => a.name.localeCompare(b.name));
      seller = sorted[0];

      // E2E-004 dependency: create tasks for this seller's opportunities
      const oppsResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}`
      );
      expect(oppsResponse.ok).toBe(true);
      const opportunities: Opportunity[] = await oppsResponse.json();
      expect(opportunities.length).toBeGreaterThanOrEqual(1);

      // Create tasks across multiple opportunities so export has data
      const tasksToCreate = [
        {
          title: 'E2E-009 Task A',
          owner: 'Alice Smith',
          due_date: '2026-04-15',
          status: 'open',
          opportunity_id: opportunities[0].id,
        },
        {
          title: 'E2E-009 Task B',
          owner: null,
          due_date: null,
          status: 'in_progress',
          opportunity_id: opportunities[Math.min(1, opportunities.length - 1)].id,
        },
      ];

      for (const task of tasksToCreate) {
        await fetch(`${BASE_URL}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(task),
        });
      }
    });

    it('seller is available for testing', () => {
      expect(seller).toHaveProperty('id');
      expect(seller).toHaveProperty('name');
    });
  });

  describe('Step 1: Export tasks CSV', () => {
    beforeAll(async () => {
      tasksExportResponse = await fetch(
        `${BASE_URL}/api/export/tasks?seller_id=${seller.id}`
      );
      tasksExportText = await tasksExportResponse.text();
      tasksRows = parseCSV(tasksExportText);
      tasksHeaders = tasksRows[0] || [];
    });

    it('clicking export tasks triggers a file download in the browser (response is successful)', () => {
      expect(tasksExportResponse.ok).toBe(true);
      expect(tasksExportResponse.status).toBe(200);
    });

    it('the response Content-Type is text/csv', () => {
      const contentType = tasksExportResponse.headers.get('content-type') || '';
      expect(contentType.toLowerCase()).toContain('text/csv');
    });

    it('the Content-Disposition header contains the seller name and date in the filename', () => {
      const disposition = tasksExportResponse.headers.get('content-disposition') || '';
      expect(disposition.toLowerCase()).toContain('attachment');
      expect(disposition.toLowerCase()).toContain('filename');

      // Seller name should appear (possibly sanitized — spaces removed or replaced)
      const sellerNamePart = seller.name.split(' ')[0].toLowerCase();
      expect(disposition.toLowerCase()).toContain(sellerNamePart);

      // Date should appear in some format (YYYY-MM-DD or similar)
      const today = new Date();
      const yearStr = today.getFullYear().toString();
      expect(disposition).toContain(yearStr);
    });

    it('the tasks CSV file has headers: Account Name, Opportunity Name, Deal Size, Task Title, Owner, Due Date, Status, Created At', () => {
      const expectedHeaders = [
        'Account Name',
        'Opportunity Name',
        'Deal Size',
        'Task Title',
        'Owner',
        'Due Date',
        'Status',
        'Created At',
      ];

      for (const header of expectedHeaders) {
        expect(
          tasksHeaders.some((h) => h.trim().toLowerCase() === header.toLowerCase()),
          `Missing header: "${header}". Found: [${tasksHeaders.join(', ')}]`
        ).toBe(true);
      }
    });

    it('the tasks CSV contains all tasks across all opportunities for the selected seller', () => {
      // Should have at least the 2 tasks we created in setup plus any others
      const dataRows = tasksRows.slice(1);
      expect(dataRows.length).toBeGreaterThanOrEqual(2);

      // Verify our test tasks are present
      const allTitles = dataRows.map((row) => {
        const titleIdx = tasksHeaders.findIndex(
          (h) => h.trim().toLowerCase() === 'task title'
        );
        return titleIdx >= 0 ? row[titleIdx] : '';
      });
      expect(allTitles).toContain('E2E-009 Task A');
      expect(allTitles).toContain('E2E-009 Task B');
    });

    it('deal size in the tasks CSV is a raw number (no $ or comma formatting)', () => {
      const dealSizeIdx = tasksHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'deal size'
      );
      expect(dealSizeIdx).toBeGreaterThanOrEqual(0);

      const dataRows = tasksRows.slice(1);
      for (const row of dataRows) {
        const dealSize = row[dealSizeIdx]?.trim();
        if (dealSize && dealSize !== '') {
          // Must not contain $ or commas
          expect(dealSize).not.toContain('$');
          expect(dealSize).not.toContain(',');
          // Must be parseable as a number
          expect(Number.isNaN(Number(dealSize))).toBe(false);
        }
      }
    });

    it('null fields in the CSV are exported as empty strings (not the literal "null")', () => {
      const dataRows = tasksRows.slice(1);
      for (const row of dataRows) {
        for (const field of row) {
          expect(field.trim().toLowerCase()).not.toBe('null');
          expect(field.trim().toLowerCase()).not.toBe('undefined');
        }
      }
    });
  });

  describe('Step 2: Export opportunities CSV', () => {
    beforeAll(async () => {
      oppsExportResponse = await fetch(
        `${BASE_URL}/api/export/opportunities?seller_id=${seller.id}`
      );
      oppsExportText = await oppsExportResponse.text();
      oppsRows = parseCSV(oppsExportText);
      oppsHeaders = oppsRows[0] || [];
    });

    it('clicking export opportunities triggers a separate file download (response is successful)', () => {
      expect(oppsExportResponse.ok).toBe(true);
      expect(oppsExportResponse.status).toBe(200);
    });

    it('the response Content-Type is text/csv', () => {
      const contentType = oppsExportResponse.headers.get('content-type') || '';
      expect(contentType.toLowerCase()).toContain('text/csv');
    });

    it('the Content-Disposition header contains the seller name and date in the filename', () => {
      const disposition = oppsExportResponse.headers.get('content-disposition') || '';
      expect(disposition.toLowerCase()).toContain('attachment');
      expect(disposition.toLowerCase()).toContain('filename');

      const sellerNamePart = seller.name.split(' ')[0].toLowerCase();
      expect(disposition.toLowerCase()).toContain(sellerNamePart);

      const today = new Date();
      const yearStr = today.getFullYear().toString();
      expect(disposition).toContain(yearStr);
    });

    it('the opportunities CSV contains columns: Account Name, Opportunity Name, Deal Size, Stage, Close Date, Probability, Next Step, Lead Source, Type, Age, Created Date', () => {
      const expectedHeaders = [
        'Account Name',
        'Opportunity Name',
        'Deal Size',
        'Stage',
        'Close Date',
        'Probability',
        'Next Step',
        'Lead Source',
        'Type',
        'Age',
        'Created Date',
      ];

      for (const header of expectedHeaders) {
        expect(
          oppsHeaders.some((h) => h.trim().toLowerCase() === header.toLowerCase()),
          `Missing header: "${header}". Found: [${oppsHeaders.join(', ')}]`
        ).toBe(true);
      }
    });

    it('the opportunities CSV is sorted by deal_size descending', () => {
      const dealSizeIdx = oppsHeaders.findIndex(
        (h) => h.trim().toLowerCase() === 'deal size'
      );
      expect(dealSizeIdx).toBeGreaterThanOrEqual(0);

      const dataRows = oppsRows.slice(1);
      expect(dataRows.length).toBeGreaterThanOrEqual(1);

      const dealSizes = dataRows.map((row) => {
        const val = row[dealSizeIdx]?.trim();
        return val && val !== '' ? Number(val) : 0;
      });

      // Verify descending order
      for (let i = 1; i < dealSizes.length; i++) {
        expect(
          dealSizes[i],
          `Row ${i + 1} deal_size (${dealSizes[i]}) should be <= row ${i} deal_size (${dealSizes[i - 1]})`
        ).toBeLessThanOrEqual(dealSizes[i - 1]);
      }
    });

    it('null fields in the opportunities CSV are exported as empty strings (not the literal "null")', () => {
      const dataRows = oppsRows.slice(1);
      for (const row of dataRows) {
        for (const field of row) {
          expect(field.trim().toLowerCase()).not.toBe('null');
          expect(field.trim().toLowerCase()).not.toBe('undefined');
        }
      }
    });
  });
});
