'use client';

import { useCallback, useRef, useState } from 'react';
import { tokens } from '@/lib/design-tokens';

type Props = {
  onFileAccepted: (file: File) => void;
  error: string | null;
  isUploading: boolean;
};

/**
 * Step 1: Drag-and-drop zone + file picker for CSV uploads.
 * Accepts only .csv files. Displays upload errors with retry.
 */
export function FileDropZone({ onFileAccepted, error, isUploading }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      setFileName(file.name);
      onFileAccepted(file);
    },
    [onFileAccepted],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset input so the same file can be re-selected
      e.target.value = '';
    },
    [handleFile],
  );

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  return (
    <div style={{ width: '100%' }}>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
          }
        }}
        aria-label="Drop a CSV file here or click to browse"
        className="transition-colors focus-ring"
        style={{
          border: `2px dashed ${isDragging ? tokens.colors.primary[600] : tokens.colors.gray[300]}`,
          borderRadius: tokens.radii.lg,
          padding: '4rem 2rem',
          textAlign: 'center',
          cursor: isUploading ? 'wait' : 'pointer',
          backgroundColor: isDragging ? tokens.colors.primary[50] : tokens.colors.gray[50],
          opacity: isUploading ? 0.6 : 1,
          pointerEvents: isUploading ? 'none' : 'auto',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          onChange={handleInputChange}
          style={{ display: 'none' }}
          aria-hidden="true"
        />

        {/* Upload icon */}
        <svg
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isDragging ? tokens.colors.primary[600] : tokens.colors.gray[400]}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ margin: '0 auto 1rem', display: 'block' }}
          aria-hidden="true"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>

        {isUploading ? (
          <div>
            <p style={{ ...tokens.typography.body, color: tokens.colors.gray[500], margin: 0 }}>
              Uploading and parsing...
            </p>
            {fileName && (
              <p style={{ ...tokens.typography.caption, color: tokens.colors.gray[400], margin: `${tokens.spacing.xs} 0 0` }}>
                {fileName}
              </p>
            )}
          </div>
        ) : (
          <div>
            <p style={{ fontSize: '1.125rem', fontWeight: 500, color: tokens.colors.gray[700], margin: '0 0 0.5rem' }}>
              Drop your Salesforce CSV here
            </p>
            <p style={{ ...tokens.typography.caption, color: tokens.colors.gray[500], margin: 0 }}>
              or click to browse &middot; .csv files only &middot; up to 10MB
            </p>
            {fileName && (
              <p style={{ ...tokens.typography.caption, color: tokens.colors.primary[600], margin: `${tokens.spacing.sm} 0 0`, fontWeight: 500 }}>
                Selected: {fileName}
              </p>
            )}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            marginTop: tokens.spacing.md,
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
    </div>
  );
}
