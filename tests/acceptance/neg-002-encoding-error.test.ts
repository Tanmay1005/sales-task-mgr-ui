import { describe, it, expect, beforeAll } from 'vitest';

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000';

describe('NEG-002: Upload non-UTF-8 encoded file and verify encoding error', () => {
  const endpoint = `${API_BASE}/api/import/preview`;

  function createLatin1CsvBuffer(): Buffer {
    // Latin-1 encoded CSV with characters that are invalid UTF-8 byte sequences
    // 0xE9 is 'é' in Latin-1 but is an incomplete multi-byte sequence in UTF-8
    // 0xF6 is 'ö' in Latin-1 but invalid as a standalone byte in UTF-8
    const header = Buffer.from('name,city,notes\n', 'utf-8');
    const row = Buffer.from([0x4A, 0x6F, 0x73, 0xE9, 0x2C, 0x4D, 0xFC, 0x6E, 0x63, 0x68, 0x65, 0x6E, 0x2C, 0x47, 0xF6, 0x6F, 0x64, 0x0A]); // José,München,Göod
    return Buffer.concat([header, row]);
  }

  function createUtf16CsvBuffer(): Buffer {
    // UTF-16 LE BOM + content
    const bom = Buffer.from([0xFF, 0xFE]);
    const content = Buffer.from('name,city\nAlice,Paris\n', 'utf16le');
    return Buffer.concat([bom, content]);
  }

  function createUtf8WithBomCsvBuffer(): Buffer {
    // UTF-8 BOM (0xEF 0xBB 0xBF) followed by valid UTF-8 CSV content
    const bom = Buffer.from([0xEF, 0xBB, 0xBF]);
    const content = Buffer.from('name,city,notes\nAlice,Paris,Good\nBob,London,Fine\n', 'utf-8');
    return Buffer.concat([bom, content]);
  }

  async function uploadCsv(csvBuffer: Buffer): Promise<Response> {
    const formData = new FormData();
    const blob = new Blob([csvBuffer], { type: 'text/csv' });
    formData.append('file', blob, 'data.csv');

    return fetch(endpoint, {
      method: 'POST',
      body: formData,
    });
  }

  describe('Non-UTF-8 file (Latin-1 encoding)', () => {
    let response: Response;
    let body: any;

    beforeAll(async () => {
      const csvBuffer = createLatin1CsvBuffer();
      response = await uploadCsv(csvBuffer);
      body = await response.json();
    });

    it('should return HTTP 400 for non-UTF-8 encoded file', () => {
      expect(response.status).toBe(400);
    });

    it('should return error code unsupported_encoding', () => {
      expect(body.error).toBe('unsupported_encoding');
    });

    it('should return the correct error message instructing UTF-8 re-export', () => {
      expect(body.message).toBe('File must be UTF-8 encoded. Please re-export your CSV as UTF-8.');
    });

    it('should not create or stage any records', () => {
      // No records, rows, data, or preview should be present in the response
      expect(body.records).toBeUndefined();
      expect(body.rows).toBeUndefined();
      expect(body.data).toBeUndefined();
      expect(body.preview).toBeUndefined();
    });
  });

  describe('Non-UTF-8 file (UTF-16 encoding)', () => {
    let response: Response;
    let body: any;

    beforeAll(async () => {
      const csvBuffer = createUtf16CsvBuffer();
      response = await uploadCsv(csvBuffer);
      body = await response.json();
    });

    it('should return HTTP 400 for UTF-16 encoded file', () => {
      expect(response.status).toBe(400);
    });

    it('should return error code unsupported_encoding for UTF-16', () => {
      expect(body.error).toBe('unsupported_encoding');
    });

    it('should return the correct error message for UTF-16', () => {
      expect(body.message).toBe('File must be UTF-8 encoded. Please re-export your CSV as UTF-8.');
    });

    it('should not create or stage any records for UTF-16 file', () => {
      expect(body.records).toBeUndefined();
      expect(body.rows).toBeUndefined();
      expect(body.data).toBeUndefined();
      expect(body.preview).toBeUndefined();
    });
  });

  describe('UTF-8 file with BOM marker', () => {
    let response: Response;
    let body: any;

    beforeAll(async () => {
      const csvBuffer = createUtf8WithBomCsvBuffer();
      response = await uploadCsv(csvBuffer);
      body = await response.json();
    });

    it('should accept and parse the UTF-8 file with BOM successfully', () => {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
    });

    it('should strip the BOM marker from the first column header', () => {
      // The BOM (0xEF 0xBB 0xBF) should not appear as part of the first header
      const bomString = '\uFEFF';
      const headers: string[] = body.headers || body.columns || Object.keys((body.rows || body.data || body.records || body.preview || [])[0] || {});

      // First header should be clean "name" without BOM prefix
      expect(headers.length).toBeGreaterThan(0);
      expect(headers[0]).not.toContain(bomString);
      expect(headers[0]).not.toMatch(/^\uFEFF/);
      expect(headers[0]).toBe('name');
    });

    it('should not include BOM marker in any data values', () => {
      const bomString = '\uFEFF';
      const rows: any[] = body.rows || body.data || body.records || body.preview || [];

      expect(rows.length).toBeGreaterThan(0);

      for (const row of rows) {
        const values = Array.isArray(row) ? row : Object.values(row);
        for (const value of values) {
          if (typeof value === 'string') {
            expect(value).not.toContain(bomString);
          }
        }
      }
    });
  });
});
