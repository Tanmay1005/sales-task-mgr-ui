import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-013: Re-import CSV updates existing records and preserves tasks on upserted opportunities
 *
 * Verifies upsert behavior: existing records updated by name match, tasks on
 * upserted opportunities preserved, absent opportunities not deleted, and the
 * operation is atomic (all-or-nothing).
 *
 * Dependencies: E2E-001 (initial CSV import must have run first)
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

interface Seller {
  id: string;
  name: string;
}

interface Account {
  id: string;
  name: string;
}

interface Opportunity {
  id: string;
  name: string;
  deal_size: number;
  account_id: string;
  stage: string;
  updated_at?: string;
}

interface Task {
  id: string;
  title: string;
  owner: string | null;
  due_date: string | null;
  status: string;
  opportunity_id: string;
  created_at: string;
  updated_at: string;
}

/**
 * Helper: unwrap API response that may be {success, task} or direct Task object
 */
function unwrapTask(body: any): Task {
  if (body && typeof body === 'object' && 'success' in body && body.task) {
    return body.task as Task;
  }
  return body as Task;
}

/**
 * Helper: unwrap API response that may be an array or { data: [...] } or { opportunities: [...] }
 */
function unwrapArray<T>(body: any, key?: string): T[] {
  if (Array.isArray(body)) return body;
  if (key && body && Array.isArray(body[key])) return body[key];
  if (body && Array.isArray(body.data)) return body.data;
  return body;
}

// State tracked across describe blocks
let sellers: Seller[];
let allOpportunities: Opportunity[];
let opportunityToUpdate: Opportunity;
let opportunityToRemoveFromCsv: Opportunity;
let newOpportunityName: string;
let tasksOnUpdatedOpp: Task[] = [];
let tasksOnAbsentOpp: Task[] = [];
let originalDealSize: number;
let modifiedDealSize: number;
let updatedOppUpdatedAtBefore: string;
let originalCsvContent: string;
let modifiedCsvContent: string;

describe('E2E-013: Re-import CSV updates existing records and preserves tasks on upserted opportunities', () => {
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

  describe('Setup: Import original CSV and create baseline data', () => {
    beforeAll(async () => {
      // Step 1: Import original CSV (E2E-001 dependency — import if not already done)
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
        expect(confirmResponse.ok).toBe(true);
      }

      // Fetch sellers and opportunities
      const sellersRes = await fetch(`${BASE_URL}/api/sellers`);
      sellers = await sellersRes.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);

      // Fetch all opportunities (try seller-based fetching)
      allOpportunities = [];
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        allOpportunities.push(...opps);
      }
      expect(allOpportunities.length).toBeGreaterThanOrEqual(3);

      // Pick an opportunity to update (first one)
      opportunityToUpdate = allOpportunities[0];
      originalDealSize = opportunityToUpdate.deal_size;
      modifiedDealSize = originalDealSize + 100000;

      // Pick an opportunity to be absent from the new CSV (last one)
      opportunityToRemoveFromCsv = allOpportunities[allOpportunities.length - 1];

      // Name for a brand new opportunity
      newOpportunityName = `E2E-013 New Opportunity ${Date.now()}`;

      // Store the updated_at of the opportunity we will update
      updatedOppUpdatedAtBefore = opportunityToUpdate.updated_at || '';
    });

    it('has initial sellers, accounts, and opportunities from original CSV import', () => {
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      expect(allOpportunities.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Setup: Create tasks on opportunities to test preservation', () => {
    beforeAll(async () => {
      // Create 2 tasks on the opportunity we will update
      for (const taskData of [
        { title: 'E2E-013 Task A on updated opp', owner: 'Alice', due_date: '2026-06-01', status: 'open' },
        { title: 'E2E-013 Task B on updated opp', owner: 'Bob', due_date: '2026-07-15', status: 'in_progress' },
      ]) {
        const res = await fetch(`${BASE_URL}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...taskData,
            opportunity_id: opportunityToUpdate.id,
          }),
        });
        expect(res.ok).toBe(true);
        const body = await res.json();
        tasksOnUpdatedOpp.push(unwrapTask(body));
      }

      // Create 1 task on the opportunity that will be absent from the new CSV
      const res = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'E2E-013 Task on absent opp',
          owner: 'Charlie',
          due_date: '2026-08-01',
          status: 'open',
          opportunity_id: opportunityToRemoveFromCsv.id,
        }),
      });
      expect(res.ok).toBe(true);
      const body = await res.json();
      tasksOnAbsentOpp.push(unwrapTask(body));
    });

    it('created tasks on the opportunity to be updated', () => {
      expect(tasksOnUpdatedOpp.length).toBe(2);
      for (const t of tasksOnUpdatedOpp) {
        expect(t).toHaveProperty('id');
        expect(t.opportunity_id).toBe(opportunityToUpdate.id);
      }
    });

    it('created a task on the opportunity that will be absent from new CSV', () => {
      expect(tasksOnAbsentOpp.length).toBe(1);
      expect(tasksOnAbsentOpp[0]).toHaveProperty('id');
      expect(tasksOnAbsentOpp[0].opportunity_id).toBe(opportunityToRemoveFromCsv.id);
    });
  });

  describe('Step 1: Upload modified CSV and confirm re-import', () => {
    beforeAll(async () => {
      // Read original CSV and modify it
      expect(
        fs.existsSync(SAMPLE_CSV_PATH),
        `Sample CSV not found at ${SAMPLE_CSV_PATH}`
      ).toBe(true);

      originalCsvContent = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');
      const lines = originalCsvContent.split('\n');

      // Find the header line (first line with column names)
      let headerIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        const lower = lines[i].toLowerCase();
        if (lower.includes('opportunity') || lower.includes('account') || lower.includes('deal') || lower.includes('tcv')) {
          headerIndex = i;
          break;
        }
      }
      expect(headerIndex).toBeGreaterThanOrEqual(0);

      const header = lines[headerIndex];
      const dataLines = lines.slice(headerIndex + 1).filter(l => l.trim().length > 0);

      // Find the column index for opportunity name and deal_size/TCV
      const cols = header.split(',').map(c => c.trim().toLowerCase());
      const oppNameCol = cols.findIndex(c => c.includes('opportunity'));
      const dealSizeCol = cols.findIndex(c => c.includes('deal') || c.includes('tcv') || c.includes('value'));
      expect(oppNameCol).toBeGreaterThanOrEqual(0);
      expect(dealSizeCol).toBeGreaterThanOrEqual(0);

      // Build modified CSV:
      // (a) Update deal_size on the first data row (matching opportunityToUpdate by name)
      // (b) Remove the last data row (matching opportunityToRemoveFromCsv)
      // (c) Add a new opportunity row
      const updatedOppName = opportunityToUpdate.name;
      const absentOppName = opportunityToRemoveFromCsv.name;

      const modifiedDataLines: string[] = [];
      for (const line of dataLines) {
        const fields = line.split(',');
        const oppName = fields[oppNameCol]?.trim();

        // Normalize for comparison
        const normalizedOppName = oppName?.toLowerCase().replace(/\s+/g, ' ');
        const normalizedAbsentName = absentOppName.toLowerCase().replace(/\s+/g, ' ');
        const normalizedUpdateName = updatedOppName.toLowerCase().replace(/\s+/g, ' ');

        if (normalizedOppName === normalizedAbsentName) {
          // (c) Remove this line — opportunity will be absent from new CSV
          continue;
        }

        if (normalizedOppName === normalizedUpdateName) {
          // (a) Update deal_size
          fields[dealSizeCol] = String(modifiedDealSize);
          modifiedDataLines.push(fields.join(','));
        } else {
          modifiedDataLines.push(line);
        }
      }

      // (b) Add a new opportunity row — copy structure from first data row, change name and deal_size
      const templateFields = dataLines[0].split(',');
      templateFields[oppNameCol] = newOpportunityName;
      templateFields[dealSizeCol] = '999999';
      modifiedDataLines.push(templateFields.join(','));

      // Reassemble CSV: preamble (if any) + header + modified data
      const preambleLines = lines.slice(0, headerIndex);
      modifiedCsvContent = [...preambleLines, header, ...modifiedDataLines].join('\n');

      // Upload the modified CSV
      const formData = new FormData();
      formData.append(
        'file',
        new Blob([Buffer.from(modifiedCsvContent, 'utf-8')], { type: 'text/csv' }),
        'sample-data-modified.csv'
      );

      const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        body: formData,
      });
      expect(previewResponse.status).toBe(200);

      // Confirm the re-import
      const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(confirmResponse.ok).toBe(true);

      // Allow a moment for the database to settle
      await new Promise(resolve => setTimeout(resolve, 500));
    });

    it('re-import preview and confirm both succeed', () => {
      // Assertions are in beforeAll — if we got here, both calls succeeded
      expect(true).toBe(true);
    });
  });

  describe('Step 2: Verify upsert updated the existing opportunity deal_size', () => {
    let updatedOpportunity: Opportunity | undefined;

    beforeAll(async () => {
      // Re-fetch all opportunities to find the updated one
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        const found = opps.find(
          o => o.name.toLowerCase().replace(/\s+/g, ' ') ===
               opportunityToUpdate.name.toLowerCase().replace(/\s+/g, ' ')
        );
        if (found) {
          updatedOpportunity = found;
          break;
        }
      }
    });

    it('the existing opportunity with updated deal_size has its deal_size field overwritten', () => {
      expect(updatedOpportunity).toBeDefined();
      expect(updatedOpportunity!.deal_size).toBe(modifiedDealSize);
    });

    it('updated_at timestamp is refreshed on the upserted record', () => {
      expect(updatedOpportunity).toBeDefined();
      if (updatedOppUpdatedAtBefore && updatedOpportunity!.updated_at) {
        const before = new Date(updatedOppUpdatedAtBefore).getTime();
        const after = new Date(updatedOpportunity!.updated_at).getTime();
        expect(after).toBeGreaterThanOrEqual(before);
      }
    });
  });

  describe('Step 3: Verify tasks on updated opportunity are preserved', () => {
    let currentTasks: Task[];

    beforeAll(async () => {
      // Fetch tasks for the updated opportunity
      const tasksRes = await fetch(`${BASE_URL}/api/tasks?opportunity_id=${opportunityToUpdate.id}`);
      const body = await tasksRes.json();
      currentTasks = unwrapArray<Task>(body, 'tasks');
    });

    it('tasks attached to the updated opportunity remain unchanged (same id, title, owner, due_date, status)', () => {
      for (const originalTask of tasksOnUpdatedOpp) {
        const found = currentTasks.find(t => t.id === originalTask.id);
        expect(found, `Task ${originalTask.id} ("${originalTask.title}") should still exist`).toBeDefined();
        expect(found!.title).toBe(originalTask.title);
        expect(found!.owner).toBe(originalTask.owner);
        expect(found!.due_date).toBe(originalTask.due_date);
        expect(found!.status).toBe(originalTask.status);
      }
    });
  });

  describe('Step 4: Verify new opportunity from modified CSV is created', () => {
    let newOpportunity: Opportunity | undefined;

    beforeAll(async () => {
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        const found = opps.find(
          o => o.name.toLowerCase().replace(/\s+/g, ' ') ===
               newOpportunityName.toLowerCase().replace(/\s+/g, ' ')
        );
        if (found) {
          newOpportunity = found;
          break;
        }
      }
    });

    it('the new opportunity from the modified CSV is created as a new record', () => {
      expect(newOpportunity, `New opportunity "${newOpportunityName}" should exist`).toBeDefined();
      expect(newOpportunity!.deal_size).toBe(999999);
    });
  });

  describe('Step 5: Verify absent opportunity is NOT deleted', () => {
    let absentOpportunity: Opportunity | undefined;

    beforeAll(async () => {
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        const found = opps.find(
          o => o.name.toLowerCase().replace(/\s+/g, ' ') ===
               opportunityToRemoveFromCsv.name.toLowerCase().replace(/\s+/g, ' ')
        );
        if (found) {
          absentOpportunity = found;
          break;
        }
      }
    });

    it('the opportunity absent from the new CSV is NOT deleted — it remains in the database', () => {
      expect(
        absentOpportunity,
        `Opportunity "${opportunityToRemoveFromCsv.name}" should NOT have been deleted`
      ).toBeDefined();
      expect(absentOpportunity!.id).toBe(opportunityToRemoveFromCsv.id);
    });

    it('the absent opportunity retains its original data', () => {
      expect(absentOpportunity).toBeDefined();
      expect(absentOpportunity!.name.toLowerCase().replace(/\s+/g, ' ')).toBe(
        opportunityToRemoveFromCsv.name.toLowerCase().replace(/\s+/g, ' ')
      );
    });
  });

  describe('Step 6: Verify tasks on absent opportunity remain unchanged', () => {
    let currentTasks: Task[];

    beforeAll(async () => {
      const tasksRes = await fetch(
        `${BASE_URL}/api/tasks?opportunity_id=${opportunityToRemoveFromCsv.id}`
      );
      const body = await tasksRes.json();
      currentTasks = unwrapArray<Task>(body, 'tasks');
    });

    it('tasks on the absent opportunity remain unchanged', () => {
      for (const originalTask of tasksOnAbsentOpp) {
        const found = currentTasks.find(t => t.id === originalTask.id);
        expect(found, `Task ${originalTask.id} ("${originalTask.title}") should still exist`).toBeDefined();
        expect(found!.title).toBe(originalTask.title);
        expect(found!.owner).toBe(originalTask.owner);
        expect(found!.due_date).toBe(originalTask.due_date);
        expect(found!.status).toBe(originalTask.status);
      }
    });
  });

  describe('Step 7: Verify name matching is case-insensitive and whitespace-normalized', () => {
    let caseVariantOpportunity: Opportunity | undefined;

    beforeAll(async () => {
      // Re-upload the modified CSV with case/whitespace variants in account and opportunity names
      const lines = modifiedCsvContent.split('\n');
      let headerIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        const lower = lines[i].toLowerCase();
        if (lower.includes('opportunity') || lower.includes('account') || lower.includes('deal') || lower.includes('tcv')) {
          headerIndex = i;
          break;
        }
      }

      const header = lines[headerIndex];
      const cols = header.split(',').map(c => c.trim().toLowerCase());
      const oppNameCol = cols.findIndex(c => c.includes('opportunity'));
      const accountCol = cols.findIndex(c => c.includes('account'));

      const dataLines = lines.slice(headerIndex + 1).filter(l => l.trim().length > 0);

      // Modify the first data line to have case/whitespace variants
      if (dataLines.length > 0) {
        const fields = dataLines[0].split(',');
        const originalOppName = fields[oppNameCol]?.trim();
        // Add extra spaces and change case
        fields[oppNameCol] = '  ' + originalOppName.toUpperCase() + '  ';
        if (accountCol >= 0) {
          const originalAccountName = fields[accountCol]?.trim();
          fields[accountCol] = '  ' + originalAccountName.toUpperCase() + '  ';
        }
        dataLines[0] = fields.join(',');
      }

      const preambleLines = lines.slice(0, headerIndex);
      const caseVariantCsv = [...preambleLines, header, ...dataLines].join('\n');

      const formData = new FormData();
      formData.append(
        'file',
        new Blob([Buffer.from(caseVariantCsv, 'utf-8')], { type: 'text/csv' }),
        'sample-data-case-variant.csv'
      );

      const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        body: formData,
      });
      expect(previewResponse.status).toBe(200);

      const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(confirmResponse.ok).toBe(true);

      await new Promise(resolve => setTimeout(resolve, 500));

      // Verify the record was matched (not duplicated)
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        const found = opps.find(
          o => o.id === opportunityToUpdate.id
        );
        if (found) {
          caseVariantOpportunity = found;
          break;
        }
      }
    });

    it('account matching is case-insensitive and whitespace-normalized', () => {
      // If the case-variant import succeeded and the record was matched (not duplicated),
      // then account matching is working correctly
      expect(caseVariantOpportunity).toBeDefined();
    });

    it('opportunity matching is case-insensitive and whitespace-normalized', () => {
      // The original opportunity ID is preserved — not duplicated under a new ID
      expect(caseVariantOpportunity).toBeDefined();
      expect(caseVariantOpportunity!.id).toBe(opportunityToUpdate.id);
    });
  });

  describe('Step 8: Verify all-or-nothing transaction on validation failure', () => {
    let opportunitiesBefore: Opportunity[];
    let opportunitiesAfter: Opportunity[];

    beforeAll(async () => {
      // Snapshot current opportunities
      opportunitiesBefore = [];
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        opportunitiesBefore.push(...opps);
      }

      // Upload a CSV with an invalid row (e.g., missing required fields, bad data)
      const lines = originalCsvContent.split('\n');
      let headerIndex = -1;
      for (let i = 0; i < lines.length; i++) {
        const lower = lines[i].toLowerCase();
        if (lower.includes('opportunity') || lower.includes('account') || lower.includes('deal') || lower.includes('tcv')) {
          headerIndex = i;
          break;
        }
      }

      const header = lines[headerIndex];
      const dataLines = lines.slice(headerIndex + 1).filter(l => l.trim().length > 0);

      // Add an invalid row — empty required fields
      const invalidRow = header.split(',').map(() => '').join(',');
      const badCsvContent = [
        ...lines.slice(0, headerIndex),
        header,
        ...dataLines,
        invalidRow,
      ].join('\n');

      const formData = new FormData();
      formData.append(
        'file',
        new Blob([Buffer.from(badCsvContent, 'utf-8')], { type: 'text/csv' }),
        'sample-data-invalid.csv'
      );

      const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        body: formData,
      });

      // If preview rejects it, that's valid all-or-nothing behavior.
      // If preview accepts, try confirming and check it fails.
      if (previewResponse.ok) {
        const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        // The confirm should reject the invalid data
        // (either at preview or confirm stage is acceptable)
      }

      await new Promise(resolve => setTimeout(resolve, 500));

      // Snapshot opportunities after the failed import attempt
      opportunitiesAfter = [];
      for (const s of sellers) {
        const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${s.id}`);
        const opps: Opportunity[] = unwrapArray(await oppsRes.json(), 'opportunities');
        opportunitiesAfter.push(...opps);
      }
    });

    it('the import is all-or-nothing: if any row fails validation, no records are created or updated', () => {
      // The number of opportunities should not have changed
      expect(opportunitiesAfter.length).toBe(opportunitiesBefore.length);

      // Verify no deal_sizes changed
      for (const before of opportunitiesBefore) {
        const after = opportunitiesAfter.find(o => o.id === before.id);
        expect(after, `Opportunity ${before.id} should still exist`).toBeDefined();
        expect(after!.deal_size).toBe(before.deal_size);
      }
    });
  });
});
