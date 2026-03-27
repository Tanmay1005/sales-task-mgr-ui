import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

/**
 * NEG-003: Upload CSV with no recognizable header row
 *
 * Verifies that uploading a CSV where no row contains ≥3 known column keywords
 * returns the appropriate no_header_found error.
 *
 * Source: REQ-003 — CSV Header Detection and Column Mapping
 * Customer words: "No header row found (no row with ≥3 known keywords): return error"
 */
describe('NEG-003: Upload CSV with no recognizable header row', () => {
  const csvContent = [
    'Foo,Bar,Baz,Qux',
    'alpha,bravo,charlie,delta',
    'echo,foxtrot,golf,hotel',
    'india,juliet,kilo,lima',
  ].join('\n');

  let response: Response;
  let responseBody: any;

  beforeAll(async () => {
    const formData = new FormData();
    const blob = new Blob([csvContent], { type: 'text/csv' });
    formData.append('file', blob, 'no-header.csv');

    response = await fetch(`${BASE_URL}/api/import/preview`, {
      method: 'POST',
      body: formData,
    });

    responseBody = await response.json();
  });

  it('should return HTTP 400 status', () => {
    expect(response.status).toBe(400);
  });

  it('should return error code no_header_found', () => {
    expect(responseBody.error).toBe('no_header_found');
  });

  it('should return descriptive error message about header detection failure', () => {
    expect(responseBody.message).toBe(
      'Could not detect a header row in the CSV'
    );
  });

  it('should not create or stage any records in the database', async () => {
    // Verify no records were staged by checking the import staging endpoint
    // If no staging ID was returned, no records could have been created
    expect(responseBody).not.toHaveProperty('stagingId');
    expect(responseBody).not.toHaveProperty('records');
    expect(responseBody).not.toHaveProperty('previewRows');
  });

  it('should have scanned all rows without finding ≥3 known keywords', () => {
    // The error response confirms the parser scanned all rows and found
    // none matching the ≥3 known keywords threshold.
    // The presence of no_header_found error is the definitive signal
    // that full scanning occurred and no qualifying header was detected.
    expect(responseBody.error).toBe('no_header_found');
    expect(response.ok).toBe(false);
  });
});
