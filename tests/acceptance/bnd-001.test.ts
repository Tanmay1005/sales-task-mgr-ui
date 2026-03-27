import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/**
 * BND-001: Parse currency, percentage, date, and boolean values from CSV with various formats
 *
 * Verifies correct parsing of currency, percentage, date, and boolean values
 * from CSV including edge cases and format variations.
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// CSV with columns: currency, percentage, date, boolean
const CSV_CONTENT = [
  'currency,percentage,date,boolean',
  '"$1,234,567.00",75%,3/25/2026,Yes',
  'USD 500,0%,2026-03-25,True',
  '£1000,100%,03/25/2026,1',
  '0,,25-Mar-26,No',
  ',,15-Jan-99,False',
  'abc,,1-Feb-05,0',
  ',,,',
  ',,,maybe',
  ',,not-a-date,',
].join('\n');

let previewResponse: Response;
let previewData: any;

describe('BND-001: Parse currency, percentage, date, and boolean values from CSV', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }

    // Write temp CSV and upload
    const tmpDir = os.tmpdir();
    const csvPath = path.join(tmpDir, 'bnd-001-test.csv');
    fs.writeFileSync(csvPath, CSV_CONTENT, 'utf-8');

    const csvBuffer = fs.readFileSync(csvPath);
    const formData = new FormData();
    formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'bnd-001-test.csv');

    previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
      method: 'POST',
      body: formData,
    });
    previewData = await previewResponse.json();

    // Cleanup temp file
    fs.unlinkSync(csvPath);
  });

  it('POST /api/import/preview returns HTTP 200', () => {
    expect(previewResponse.status).toBe(200);
  });

  it('preview response contains parsed rows', () => {
    expect(previewData).toBeDefined();
    expect(previewData.rows || previewData.records || previewData.data).toBeDefined();
  });

  // Helper to get parsed rows from response (adapts to API shape)
  function getRows(): any[] {
    return previewData.rows || previewData.records || previewData.data || [];
  }

  describe('Currency parsing', () => {
    it("Currency '$1,234,567.00' parses to float 1234567.00", () => {
      const rows = getRows();
      expect(rows.length).toBeGreaterThanOrEqual(1);
      const val = rows[0].currency;
      expect(val).toBeCloseTo(1234567.0, 2);
    });

    it("Currency 'USD 500' parses to float 500.00", () => {
      const rows = getRows();
      const val = rows[1].currency;
      expect(val).toBeCloseTo(500.0, 2);
    });

    it("Currency '£1000' parses to float 1000.00", () => {
      const rows = getRows();
      const val = rows[2].currency;
      expect(val).toBeCloseTo(1000.0, 2);
    });

    it("Currency '0' parses to float 0.00", () => {
      const rows = getRows();
      const val = rows[3].currency;
      expect(val).toBeCloseTo(0.0, 2);
    });

    it('Empty currency field stores as null', () => {
      const rows = getRows();
      const val = rows[4].currency;
      expect(val).toBeNull();
    });

    it("Currency 'abc' (non-numeric after stripping) stores as null", () => {
      const rows = getRows();
      const val = rows[5].currency;
      expect(val).toBeNull();
    });
  });

  describe('Percentage parsing', () => {
    it("Percentage '75%' stores as 0.75", () => {
      const rows = getRows();
      const val = rows[0].percentage;
      expect(val).toBeCloseTo(0.75, 4);
    });

    it("Percentage '0%' stores as 0.0", () => {
      const rows = getRows();
      const val = rows[1].percentage;
      expect(val).toBeCloseTo(0.0, 4);
    });

    it("Percentage '100%' stores as 1.0", () => {
      const rows = getRows();
      const val = rows[2].percentage;
      expect(val).toBeCloseTo(1.0, 4);
    });

    it('Empty percentage field stores as null', () => {
      const rows = getRows();
      const val = rows[3].percentage;
      expect(val).toBeNull();
    });
  });

  describe('Date parsing', () => {
    it("Date '3/25/2026' (M/D/YYYY) parses to '2026-03-25'", () => {
      const rows = getRows();
      const val = rows[0].date;
      expect(val).toBe('2026-03-25');
    });

    it("Date '2026-03-25' (YYYY-MM-DD) parses to '2026-03-25'", () => {
      const rows = getRows();
      const val = rows[1].date;
      expect(val).toBe('2026-03-25');
    });

    it("Date '03/25/2026' (MM/DD/YYYY) parses to '2026-03-25'", () => {
      const rows = getRows();
      const val = rows[2].date;
      expect(val).toBe('2026-03-25');
    });

    it("Date '25-Mar-26' (D-Mon-YY) parses to '2026-03-25' (26→2026 per pivot rule 00-49→2000s)", () => {
      const rows = getRows();
      const val = rows[3].date;
      expect(val).toBe('2026-03-25');
    });

    it("Date '15-Jan-99' parses to '1999-01-15' (99→1999 per pivot rule 50-99→1900s)", () => {
      const rows = getRows();
      const val = rows[4].date;
      expect(val).toBe('1999-01-15');
    });

    it("Date '1-Feb-05' parses to '2005-02-01' (05→2005 per pivot rule)", () => {
      const rows = getRows();
      const val = rows[5].date;
      expect(val).toBe('2005-02-01');
    });

    it('Empty date field stores as null', () => {
      const rows = getRows();
      const val = rows[6].date;
      expect(val).toBeNull();
    });

    it("Date 'not-a-date' stores as null", () => {
      const rows = getRows();
      const val = rows[8].date;
      expect(val).toBeNull();
    });
  });

  describe('Boolean parsing', () => {
    it("Boolean 'Yes' stores as true", () => {
      const rows = getRows();
      expect(rows[0].boolean).toBe(true);
    });

    it("Boolean 'True' stores as true", () => {
      const rows = getRows();
      expect(rows[1].boolean).toBe(true);
    });

    it("Boolean '1' stores as true", () => {
      const rows = getRows();
      expect(rows[2].boolean).toBe(true);
    });

    it("Boolean 'No' stores as false", () => {
      const rows = getRows();
      expect(rows[3].boolean).toBe(false);
    });

    it("Boolean 'False' stores as false", () => {
      const rows = getRows();
      expect(rows[4].boolean).toBe(false);
    });

    it("Boolean '0' stores as false", () => {
      const rows = getRows();
      expect(rows[5].boolean).toBe(false);
    });

    it("Boolean '' (empty) stores as false", () => {
      const rows = getRows();
      expect(rows[6].boolean).toBe(false);
    });

    it("Boolean 'maybe' stores as false", () => {
      const rows = getRows();
      expect(rows[7].boolean).toBe(false);
    });
  });
});
