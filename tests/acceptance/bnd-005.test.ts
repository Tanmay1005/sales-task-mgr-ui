import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/**
 * BND-005: Seller matching normalizes whitespace and is case-insensitive
 *
 * Verifies seller matching normalizes whitespace, is case-insensitive,
 * handles empty owner fields (→ Unassigned), and auto-creates new sellers.
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// CSV with Opportunity Owner variations for seller normalization testing.
// Minimal required columns: Opportunity Name, Account Name, Opportunity Owner,
// Stage, Close Date, Amount (matching Salesforce CSV structure).
const CSV_CONTENT = [
  'Opportunity Name,Account Name,Opportunity Owner,Stage,Close Date,Amount',
  'Deal-1,Acme Corp,Arnold Britto,Prospecting,12/31/2026,10000',
  'Deal-2,Beta Inc,arnold britto,Qualification,12/31/2026,20000',
  'Deal-3,Gamma LLC,Arnold  Britto,Proposal,12/31/2026,30000',
  'Deal-4,Delta Co,  Arnold Britto  ,Negotiation,12/31/2026,40000',
  'Deal-5,Epsilon Ltd,,Closed Won,12/31/2026,50000',
  'Deal-6,Zeta Corp,New Seller Name,Prospecting,12/31/2026,60000',
].join('\n');

let previewResponse: Response;
let previewData: any;
let confirmResponse: Response;
let confirmData: any;
let sellersAfterImport: any[];

describe('BND-005: Seller matching normalizes whitespace and is case-insensitive', () => {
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
    const csvPath = path.join(tmpDir, 'bnd-005-test.csv');
    fs.writeFileSync(csvPath, CSV_CONTENT, 'utf-8');

    const csvBuffer = fs.readFileSync(csvPath);
    const formData = new FormData();
    formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'bnd-005-test.csv');

    previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
      method: 'POST',
      body: formData,
    });
    previewData = await previewResponse.json();

    // Confirm import to persist to database
    confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    confirmData = await confirmResponse.json();

    // Fetch sellers after import
    const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
    sellersAfterImport = sellersResponse.ok ? await sellersResponse.json() : [];

    // Cleanup temp file
    fs.unlinkSync(csvPath);
  });

  it('POST /api/import/preview returns HTTP 200', () => {
    expect(previewResponse.status).toBe(200);
  });

  it('POST /api/import/confirm returns HTTP 200', () => {
    expect(confirmResponse.status).toBe(200);
  });

  describe('Whitespace normalization and case-insensitive matching', () => {
    it('all Arnold Britto variants match to the same single seller record', () => {
      // 4 owner variations (normal, lowercase, double-space, leading/trailing)
      // should all collapse to one seller: "Arnold Britto"
      const arnoldSellers = sellersAfterImport.filter(
        (s: any) => s.name.toLowerCase().trim() === 'arnold britto'
      );
      expect(arnoldSellers).toHaveLength(1);
    });

    it('extra whitespace is collapsed to single spaces before matching', () => {
      // "Arnold  Britto" (double space) should not create a separate seller
      const doubleSpaceSeller = sellersAfterImport.find(
        (s: any) => s.name.includes('  ')
      );
      expect(doubleSpaceSeller).toBeUndefined();
    });

    it('matching is case-insensitive and trimmed', () => {
      // "arnold britto" (lowercase) should not create a separate seller
      // and no seller name should have leading/trailing spaces
      const arnoldVariants = sellersAfterImport.filter(
        (s: any) => s.name.toLowerCase().trim() === 'arnold britto'
      );
      expect(arnoldVariants).toHaveLength(1);
      // The stored name should be clean (no leading/trailing whitespace)
      expect(arnoldVariants[0].name.trim()).toBe(arnoldVariants[0].name);
    });

    it('preview detects exactly 3 unique sellers after normalization', () => {
      // Arnold Britto (4 variants → 1), Unassigned (empty → 1), New Seller Name (1)
      expect(previewData.sellers).toBe(3);
    });
  });

  describe('Empty owner field handling', () => {
    it('empty owner field creates an Unassigned seller', () => {
      const unassigned = sellersAfterImport.find(
        (s: any) => s.name.toLowerCase() === 'unassigned'
      );
      expect(unassigned).toBeDefined();
      expect(unassigned.name).toBe('Unassigned');
    });
  });

  describe('Auto-creation of new sellers', () => {
    it('unrecognized name auto-creates a new seller record', () => {
      const newSeller = sellersAfterImport.find(
        (s: any) => s.name === 'New Seller Name'
      );
      expect(newSeller).toBeDefined();
    });

    it('auto-created seller has no email', () => {
      const newSeller = sellersAfterImport.find(
        (s: any) => s.name === 'New Seller Name'
      );
      expect(newSeller).toBeDefined();
      // Email should be null, undefined, or empty string
      const email = newSeller.email;
      expect(!email || email === '').toBe(true);
    });
  });

  describe('Final seller table state', () => {
    it('sellers table contains exactly 3 sellers after import (deduplicated)', () => {
      expect(sellersAfterImport).toHaveLength(3);
    });

    it('sellers table contains Arnold Britto, Unassigned, and New Seller Name', () => {
      const sellerNames = sellersAfterImport
        .map((s: any) => s.name)
        .sort();
      expect(sellerNames).toEqual(
        ['Arnold Britto', 'New Seller Name', 'Unassigned'].sort()
      );
    });
  });
});
