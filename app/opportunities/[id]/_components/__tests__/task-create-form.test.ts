/**
 * Tests for task creation form validation logic.
 * Tests client-side validation rules without React rendering (node:test compatible).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Mirror the client-side validation logic from task-create-form.tsx
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type FieldErrors = {
  title?: string;
  owner?: string;
  due_date?: string;
};

function validate(title: string, owner: string, dueDate: string): FieldErrors {
  const errors: FieldErrors = {};
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    errors.title = 'Title is required';
  } else if (trimmedTitle.length > 500) {
    errors.title = 'Title must be 500 characters or fewer';
  }
  if (owner.trim().length > 200) {
    errors.owner = 'Owner must be 200 characters or fewer';
  }
  if (dueDate && !ISO_DATE_RE.test(dueDate)) {
    errors.due_date = 'Invalid date format. Use YYYY-MM-DD';
  }
  return errors;
}

describe('TaskCreateForm validation', () => {
  describe('title validation', () => {
    it('requires non-empty title', () => {
      const errors = validate('', '', '');
      assert.equal(errors.title, 'Title is required');
    });

    it('rejects whitespace-only title', () => {
      const errors = validate('   ', '', '');
      assert.equal(errors.title, 'Title is required');
    });

    it('rejects title over 500 characters', () => {
      const errors = validate('x'.repeat(501), '', '');
      assert.ok(errors.title?.includes('500'));
    });

    it('accepts title at exactly 500 characters', () => {
      const errors = validate('x'.repeat(500), '', '');
      assert.equal(errors.title, undefined);
    });

    it('accepts valid title', () => {
      const errors = validate('Follow up with buyer', '', '');
      assert.equal(errors.title, undefined);
    });
  });

  describe('owner validation', () => {
    it('accepts empty owner', () => {
      const errors = validate('Task', '', '');
      assert.equal(errors.owner, undefined);
    });

    it('accepts owner at 200 characters', () => {
      const errors = validate('Task', 'x'.repeat(200), '');
      assert.equal(errors.owner, undefined);
    });

    it('rejects owner over 200 characters', () => {
      const errors = validate('Task', 'x'.repeat(201), '');
      assert.ok(errors.owner?.includes('200'));
    });
  });

  describe('due_date validation', () => {
    it('accepts empty due date', () => {
      const errors = validate('Task', '', '');
      assert.equal(errors.due_date, undefined);
    });

    it('accepts valid YYYY-MM-DD date', () => {
      const errors = validate('Task', '', '2026-03-25');
      assert.equal(errors.due_date, undefined);
    });

    it('rejects invalid date format', () => {
      const errors = validate('Task', '', '03/25/2026');
      assert.ok(errors.due_date?.includes('YYYY-MM-DD'));
    });

    it('rejects partial date', () => {
      const errors = validate('Task', '', '2026-03');
      assert.ok(errors.due_date);
    });
  });

  describe('multiple errors', () => {
    it('reports all errors simultaneously', () => {
      const errors = validate('', 'x'.repeat(201), 'bad-date');
      assert.ok(errors.title);
      assert.ok(errors.owner);
      assert.ok(errors.due_date);
    });
  });

  describe('form submission payload', () => {
    it('builds correct payload with all fields', () => {
      const title = '  Follow up with buyer  ';
      const owner = '  Arnold Britto  ';
      const dueDate = '2026-04-01';

      const payload: { title: string; owner?: string; due_date?: string } = {
        title: title.trim(),
      };
      if (owner.trim()) payload.owner = owner.trim();
      if (dueDate) payload.due_date = dueDate;

      assert.equal(payload.title, 'Follow up with buyer');
      assert.equal(payload.owner, 'Arnold Britto');
      assert.equal(payload.due_date, '2026-04-01');
    });

    it('omits empty optional fields from payload', () => {
      const payload: { title: string; owner?: string; due_date?: string } = {
        title: 'Call CTO',
      };
      const owner = '  ';
      const dueDate = '';
      if (owner.trim()) payload.owner = owner.trim();
      if (dueDate) payload.due_date = dueDate;

      assert.equal(payload.title, 'Call CTO');
      assert.equal(payload.owner, undefined);
      assert.equal(payload.due_date, undefined);
    });
  });

  describe('form state transitions', () => {
    it('clears field errors on valid resubmission', () => {
      // First attempt: invalid
      const errors1 = validate('', '', '');
      assert.ok(errors1.title);

      // Second attempt: valid
      const errors2 = validate('Valid title', '', '');
      assert.equal(Object.keys(errors2).length, 0);
    });
  });
});
