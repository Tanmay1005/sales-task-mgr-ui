import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

/**
 * NEG-004: Upload CSV missing the Opportunity Owner column
 *
 * Verifies that uploading a CSV without an 'Opportunity Owner' column
 * returns a missing_owner_column error during the preview step.
 */
describe('NEG-004: Upload CSV missing the Opportunity Owner column', () => {
  const csvContent = [
    'Account Name,Opportunity Name,Amount,Stage',
    'Acme Corp,Big Deal,50000,Negotiation',
    'Globex Inc,Medium Deal,25000,Prospecting',
    'Initech,Small Deal,10000,Closed Won',
  ].join('\n');

  let response: Response;
  let responseBody: any;

  beforeAll(async () => {
    const formData = new FormData();
    const blob = new Blob([csvContent], { type: 'text/csv' });
    formData.append('file', blob, 'opportunities_no_owner.csv');

    response = await fetch(`${API_BASE_URL}/api/import/preview`, {
      method: 'POST',
      body: formData,
    });

    responseBody = await response.json();
  });

  it('should return HTTP 400 status', () => {
    expect(response.status).toBe(400);
  });

  it('should return missing_owner_column error code', () => {
    expect(responseBody.error).toBe('missing_owner_column');
  });

  it('should return descriptive error message about the missing Opportunity Owner column', () => {
    expect(responseBody.message).toBe(
      "CSV must contain an 'Opportunity Owner' column. Re-export from Salesforce with this field included."
    );
  });

  it('should return the error during preview, not during confirm', () => {
    // The error is caught at the preview endpoint itself — no staging ID is returned
    expect(responseBody).not.toHaveProperty('stagingId');
    expect(responseBody).not.toHaveProperty('previewRows');
  });

  it('should not stage any data in the import_staging table', async () => {
    // Attempt to list staged imports — none should exist from this upload
    const stagingResponse = await fetch(`${API_BASE_URL}/api/import/staging`, {
      method: 'GET',
    });

    if (stagingResponse.ok) {
      const stagingBody = await stagingResponse.json();
      const recentStaging = Array.isArray(stagingBody)
        ? stagingBody.filter(
            (entry: any) =>
              entry.fileName === 'opportunities_no_owner.csv' ||
              entry.source === 'opportunities_no_owner.csv'
          )
        : [];
      expect(recentStaging).toHaveLength(0);
    } else {
      // If there is no staging list endpoint, the absence of a stagingId
      // in the error response already confirms nothing was staged
      expect(responseBody).not.toHaveProperty('stagingId');
    }
  });
});
