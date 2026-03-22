'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ParseResult } from '@/lib/csv/types.js';
import { FileDropZone } from './FileDropZone.js';
import { ColumnMappingReview } from './ColumnMappingReview.js';
import { DataPreview } from './DataPreview.js';
import { ImportConfirm } from './ImportConfirm.js';
import { tokens } from '@/lib/design-tokens';

type Seller = { id: string; name: string };

const STEP_LABELS = ['Upload', 'Map Columns', 'Preview', 'Import'] as const;
type StepNumber = 1 | 2 | 3 | 4;

const HEADER_DETECTION_ERROR_PREFIX = 'Could not detect column headers';

/** Extract first non-empty row from CSV text as raw column names (for manual mapping fallback). */
function extractRawHeaders(csvText: string): string[] {
  const lines = csvText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Simple CSV split — handles basic cases, not quoted commas
    // This is only for column name extraction in the manual mapping UI
    return trimmed.split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  }
  return [];
}

/**
 * 4-step import wizard state machine.
 *
 * Step 1: File drop zone → uploads to POST /api/import/upload
 * Step 2: Column mapping review (auto or manual) + default seller
 * Step 3: 5-row data preview
 * Step 4: Confirm and trigger import
 */
export function ImportWizard() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<StepNumber>(1);

  // Step 1 state
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Parse result (populated after successful upload)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [headerDetectionFailed, setHeaderDetectionFailed] = useState(false);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);

  // Step 2 state
  const [hasEmptyOwnerRows, setHasEmptyOwnerRows] = useState(false);
  const [defaultSellerId, setDefaultSellerId] = useState<string | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [sellersLoading, setSellersLoading] = useState(false);
  const [manualMappings, setManualMappings] = useState<Record<string, string>>({});

  // Step 4 state
  const [isImporting, setIsImporting] = useState(false);
  const [importComplete, setImportComplete] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Step timing for UX logging
  const stepStartTimeRef = useRef<number>(Date.now());

  // Log step transitions
  const logStepTransition = useCallback((from: StepNumber, to: StepNumber, direction: 'forward' | 'back') => {
    const timeOnStep = Date.now() - stepStartTimeRef.current;
    console.log(`[ImportWizard] Step ${from} → ${to} (${direction}), time on step: ${timeOnStep}ms`);
    stepStartTimeRef.current = Date.now();
  }, []);

  // Fetch sellers when needed (Step 2 with empty owner rows)
  const sellersFetchedRef = useRef(false);
  useEffect(() => {
    if (hasEmptyOwnerRows && !sellersFetchedRef.current && !sellersLoading) {
      sellersFetchedRef.current = true;
      setSellersLoading(true);
      fetch('/api/sellers')
        .then((res) => res.json())
        .then((data: { sellers?: Seller[] }) => {
          setSellers(data.sellers ?? []);
        })
        .catch(() => {
          console.error('[ImportWizard] Failed to fetch sellers');
        })
        .finally(() => setSellersLoading(false));
    }
  }, [hasEmptyOwnerRows, sellersLoading]);

  // Step 1: Handle file upload
  const handleFileAccepted = useCallback(async (file: File) => {
    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/import/upload', {
        method: 'POST',
        body: formData,
      });

      const body = await response.json();

      if (!response.ok || !body.success) {
        const message: string = body.message ?? 'Upload failed. Please try again.';

        // Header detection failure → advance to Step 2 with manual mapping
        if (message.startsWith(HEADER_DETECTION_ERROR_PREFIX)) {
          const text = await file.text();
          const headers = extractRawHeaders(text);
          setHeaderDetectionFailed(true);
          setRawHeaders(headers);
          // Create a minimal ParseResult for Step 2
          setParseResult({
            headerRowIndex: -1,
            mappings: [],
            rows: [],
            skippedPreambleRows: 0,
            errors: [],
          });
          logStepTransition(1, 2, 'forward');
          setCurrentStep(2);
          setIsUploading(false);
          return;
        }

        setUploadError(message);
        setIsUploading(false);
        return;
      }

      const result: ParseResult = body.data;
      setParseResult(result);
      setHeaderDetectionFailed(false);

      // Check for empty owner rows
      const ownerField = 'opportunity.owner';
      const emptyOwners = result.rows.some(
        (row) => !row.fields[ownerField] || String(row.fields[ownerField]).trim() === '',
      );
      setHasEmptyOwnerRows(emptyOwners);

      // Advance to Step 2
      logStepTransition(1, 2, 'forward');
      setCurrentStep(2);
    } catch {
      setUploadError('Network error. Please check your connection and try again.');
    } finally {
      setIsUploading(false);
    }
  }, [logStepTransition]);

  // Navigation
  const goToStep = useCallback(
    (targetStep: StepNumber) => {
      if (targetStep >= currentStep) return; // Can only go back via step indicators
      if (targetStep < 1) return;
      logStepTransition(currentStep, targetStep, 'back');
      setCurrentStep(targetStep);
    },
    [currentStep, logStepTransition],
  );

  const handleNextFromStep2 = useCallback(() => {
    logStepTransition(2, 3, 'forward');

    // Log manual mapping actions
    if (headerDetectionFailed) {
      for (const [csvHeader, field] of Object.entries(manualMappings)) {
        if (field) {
          console.log(`[ImportWizard] Manual mapping: "${csvHeader}" → "${field}"`);
        }
      }
    }

    setCurrentStep(3);
  }, [logStepTransition, headerDetectionFailed, manualMappings]);

  const handleNextFromStep3 = useCallback(() => {
    logStepTransition(3, 4, 'forward');
    setCurrentStep(4);
  }, [logStepTransition]);

  // Step 4: Confirm import
  const handleConfirmImport = useCallback(async () => {
    if (!parseResult || isImporting) return;

    setImportError(null);
    setIsImporting(true);

    try {
      // Build payload matching ImportRequest shape expected by /api/import/confirm
      // ParseResult has `mappings`, confirm route expects `columnMappings`
      const columnMappings = (parseResult.mappings ?? []).map((m: { csvHeader: string; mappedField: string | null; status: string }) => ({
        csvHeader: m.csvHeader,
        mappedField: m.mappedField,
        status: m.status,
      }));
      const payload: Record<string, unknown> = {
        rows: parseResult.rows,
        columnMappings,
      };
      if (defaultSellerId) {
        // Resolve seller ID to name for the confirm endpoint
        const seller = sellers.find((s) => s.id === defaultSellerId);
        if (seller) payload.defaultSellerName = seller.name;
      }
      if (headerDetectionFailed && Object.keys(manualMappings).length > 0) {
        payload.manualMappings = manualMappings;
      }

      const response = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await response.json();

      if (!response.ok || !body.success) {
        setImportError(body.message ?? 'Import failed. Please try again.');
        setIsImporting(false);
        return;
      }

      // Import succeeded
      console.log('[ImportWizard] Import completed successfully');
      setImportComplete(true);
      logStepTransition(4, 4, 'forward');

      // Redirect to the first seller's dashboard after a short delay (for toast)
      try {
        const sellersRes = await fetch('/api/sellers');
        const sellersData = await sellersRes.json();
        const firstSeller = sellersData.sellers?.[0];
        if (firstSeller) {
          setTimeout(() => router.push(`/sellers/${firstSeller.id}/dashboard`), 1500);
        }
      } catch {
        // Non-blocking — user can navigate manually
      }
    } catch {
      setImportError('Network error during import. Your data was not saved. Please try again.');
    } finally {
      setIsImporting(false);
    }
  }, [parseResult, defaultSellerId, headerDetectionFailed, manualMappings, isImporting, logStepTransition]);

  // Can proceed from Step 2?
  // Allow proceeding even without a default seller — rows with empty owners
  // will have sellers auto-created or skipped during import
  const canProceedFromStep2 = !hasEmptyOwnerRows || defaultSellerId !== null || sellers.length === 0;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      {/* Connected-dot step indicator (sequential, not clickable forward) */}
      <nav aria-label="Import progress" style={{ marginBottom: tokens.spacing['2xl'] }}>
        <ol
          style={{
            display: 'flex',
            listStyle: 'none',
            padding: 0,
            margin: 0,
            alignItems: 'center',
          }}
        >
          {STEP_LABELS.map((label, idx) => {
            const stepNum = (idx + 1) as StepNumber;
            const isActive = stepNum === currentStep;
            const isCompleted = stepNum < currentStep;
            const isClickable = stepNum < currentStep;
            const isLast = idx === STEP_LABELS.length - 1;

            const dotColor = isActive
              ? tokens.colors.primary[600]
              : isCompleted
                ? tokens.colors.success[600]
                : tokens.colors.gray[300];

            return (
              <li key={label} style={{ display: 'flex', alignItems: 'center', flex: isLast ? '0 0 auto' : 1 }}>
                {/* Dot + label group */}
                <button
                  type="button"
                  onClick={() => isClickable && goToStep(stepNum)}
                  disabled={!isClickable}
                  aria-current={isActive ? 'step' : undefined}
                  className="focus-ring"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: tokens.spacing.xs,
                    background: 'none',
                    border: 'none',
                    padding: `${tokens.spacing.xs} ${tokens.spacing.sm}`,
                    cursor: isClickable ? 'pointer' : 'default',
                    borderRadius: tokens.radii.md,
                    minWidth: '3.5rem',
                  }}
                >
                  <span
                    style={{
                      width: isActive ? '2rem' : '1.5rem',
                      height: isActive ? '2rem' : '1.5rem',
                      borderRadius: '50%',
                      backgroundColor: dotColor,
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      transition: 'all 150ms ease',
                    }}
                  >
                    {isCompleted ? '\u2713' : stepNum}
                  </span>
                  <span
                    style={{
                      ...tokens.typography.caption,
                      color: isActive ? tokens.colors.primary[600] : isCompleted ? tokens.colors.success[600] : tokens.colors.gray[400],
                      fontWeight: isActive ? 600 : 400,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </span>
                </button>

                {/* Connector line */}
                {!isLast && (
                  <div
                    style={{
                      flex: 1,
                      height: '2px',
                      backgroundColor: isCompleted ? tokens.colors.success[600] : tokens.colors.gray[200],
                      margin: `0 -${tokens.spacing.xs}`,
                      marginBottom: '1.25rem',
                      transition: 'background-color 150ms ease',
                    }}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step content */}
      <div>
        {currentStep === 1 && (
          <FileDropZone
            onFileAccepted={handleFileAccepted}
            error={uploadError}
            isUploading={isUploading}
          />
        )}

        {currentStep === 2 && parseResult && (
          <div>
            <ColumnMappingReview
              parseResult={parseResult}
              headerDetectionFailed={headerDetectionFailed}
              rawHeaders={rawHeaders}
              hasEmptyOwnerRows={hasEmptyOwnerRows}
              sellers={sellers}
              sellersLoading={sellersLoading}
              defaultSellerId={defaultSellerId}
              onDefaultSellerSelect={setDefaultSellerId}
              onManualMappingsChange={setManualMappings}
            />

            <div style={{ marginTop: tokens.spacing.xl, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={handleNextFromStep2}
                disabled={!canProceedFromStep2}
                className="btn-primary focus-ring"
                title={
                  !canProceedFromStep2
                    ? 'Please select a default seller for rows with missing owners'
                    : undefined
                }
                style={{
                  padding: '0.5rem 1.25rem',
                  opacity: canProceedFromStep2 ? 1 : 0.5,
                  cursor: canProceedFromStep2 ? 'pointer' : 'not-allowed',
                }}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {currentStep === 3 && parseResult && (
          <div>
            <DataPreview parseResult={parseResult} />

            <div style={{ marginTop: tokens.spacing.xl, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={handleNextFromStep3}
                className="btn-primary focus-ring"
                style={{ padding: '0.5rem 1.25rem' }}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {currentStep === 4 && parseResult && (
          <ImportConfirm
            totalRows={parseResult.rows.length}
            matchedColumns={parseResult.mappings.filter((m) => m.status === 'matched').length}
            isImporting={isImporting}
            importComplete={importComplete}
            error={importError}
            onConfirm={handleConfirmImport}
          />
        )}
      </div>
    </div>
  );
}
