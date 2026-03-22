'use client';

import { tokens } from '@/lib/design-tokens';
import { useToast } from '@/components/ui/toast';
import { useEffect, useRef } from 'react';

type Props = {
  totalRows: number;
  matchedColumns: number;
  isImporting: boolean;
  importComplete?: boolean;
  error: string | null;
  onConfirm: () => void;
};

/**
 * Step 4: Confirm import trigger with summary and loading state.
 * Shows a final summary before the user commits the import.
 */
export function ImportConfirm({ totalRows, matchedColumns, isImporting, importComplete, error, onConfirm }: Props) {
  const { toast } = useToast();
  const toastedRef = useRef(false);

  useEffect(() => {
    if (importComplete && !toastedRef.current) {
      toastedRef.current = true;
      toast(`${totalRows.toLocaleString()} opportunities imported`, 'success');
    }
  }, [importComplete, totalRows, toast]);

  return (
    <div>
      <div
        style={{
          padding: tokens.spacing.xl,
          backgroundColor: tokens.colors.success[50],
          border: `1px solid ${tokens.colors.success[100]}`,
          borderRadius: tokens.radii.lg,
          marginBottom: tokens.spacing.md,
        }}
      >
        <h3 style={{ margin: `0 0 ${tokens.spacing.sm}`, color: tokens.colors.success[800], fontSize: '1rem' }}>
          Ready to Import
        </h3>
        <ul style={{ margin: 0, padding: '0 0 0 1.25rem', color: tokens.colors.gray[700], ...tokens.typography.body }}>
          <li>{totalRows.toLocaleString()} data rows will be processed</li>
          <li>{matchedColumns} columns mapped to known fields</li>
        </ul>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginBottom: tokens.spacing.md,
            padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
            backgroundColor: tokens.colors.danger[50],
            border: `1px solid ${tokens.colors.danger[100]}`,
            borderRadius: tokens.radii.md,
            color: tokens.colors.danger[800],
            ...tokens.typography.body,
          }}
        >
          {error}
        </div>
      )}

      <button
        onClick={onConfirm}
        disabled={isImporting}
        type="button"
        className="btn-primary focus-ring"
        style={{
          padding: '0.625rem 1.5rem',
          cursor: isImporting ? 'wait' : 'pointer',
          opacity: isImporting ? 0.6 : 1,
        }}
      >
        {isImporting ? 'Importing...' : 'Confirm Import'}
      </button>
    </div>
  );
}
