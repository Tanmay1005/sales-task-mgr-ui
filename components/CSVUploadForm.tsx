'use client';

import { useState, useRef, useCallback } from 'react';

interface CSVUploadFormProps {
  onUpload: (file: File) => void;
}

export function CSVUploadForm({ onUpload }: CSVUploadFormProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndUpload = useCallback(
    (file: File) => {
      setError('');

      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Only .csv files are accepted');
        return;
      }

      if (file.size === 0) {
        setError('The uploaded file contains no data');
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        setError('File must be under 10MB');
        return;
      }

      onUpload(file);
    },
    [onUpload]
  );

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) validateAndUpload(file);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) validateAndUpload(file);
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
        className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 cursor-pointer transition-colors ${
          isDragging
            ? 'border-blue-400 bg-blue-50'
            : 'border-gray-300 bg-white hover:border-gray-400'
        }`}
      >
        <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="mt-4 text-sm font-medium text-gray-700">
          Drop your CSV file here, or click to browse
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Salesforce export (.csv, max 10MB)
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          onChange={handleChange}
          className="hidden"
          aria-describedby={error ? 'upload-error' : undefined}
        />
      </div>

      {error && (
        <p id="upload-error" role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
