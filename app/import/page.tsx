'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CSVUploadForm } from '@/components/CSVUploadForm';
import { ImportSummary } from '@/components/ImportSummary';
import { NavBar } from '@/components/NavBar';

interface PreviewData {
  import_token: string;
  created_at: string;
  sellers: number;
  accounts: number;
  opportunities: number;
  total_pipeline_value: number;
  warnings: string[];
  seller_names: string[];
}

type ImportState = 'idle' | 'uploading' | 'previewing' | 'confirming' | 'success' | 'error';

export default function ImportPage() {
  const router = useRouter();
  const [state, setState] = useState<ImportState>('idle');
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ sellers: number; accounts: number; opportunities: number } | null>(null);

  async function handleUpload(file: File) {
    setState('uploading');
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/import/preview', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Upload failed');
        setState('error');
        return;
      }

      setPreview(data);
      setState('previewing');
    } catch {
      setError('Network error. Please try again.');
      setState('error');
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setState('confirming');
    setError('');

    try {
      const res = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ import_token: preview.import_token }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Import failed');
        setState('error');
        return;
      }

      setResult(data);
      setState('success');
    } catch {
      setError('Network error. Please try again.');
      setState('error');
    }
  }

  function handleCancel() {
    setPreview(null);
    setState('idle');
    setError('');
  }

  function handleExpired() {
    setPreview(null);
    setError('Import session expired. Please upload again.');
    setState('error');
  }

  return (
    <div className="min-h-screen">
      <nav aria-label="Main navigation" className="bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center">
          <a href="/" className="text-lg font-semibold text-gray-900 hover:text-blue-600 transition-colors">
            Sales Task Manager
          </a>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Import CSV</h1>

        <div aria-live="polite">
          {state === 'idle' && (
            <CSVUploadForm onUpload={handleUpload} />
          )}

          {state === 'uploading' && (
            <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
              <p className="text-gray-600">Uploading and parsing CSV...</p>
            </div>
          )}

          {state === 'previewing' && preview && (
            <ImportSummary
              summary={preview}
              onConfirm={handleConfirm}
              onCancel={handleCancel}
              onExpired={handleExpired}
            />
          )}

          {state === 'confirming' && (
            <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
              <p className="text-gray-600">Importing data...</p>
            </div>
          )}

          {state === 'success' && result && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-8 text-center">
              <h2 className="text-lg font-semibold text-green-800">Import Successful</h2>
              <p className="mt-2 text-green-700">
                Imported {result.sellers} seller(s), {result.accounts} account(s), and {result.opportunities} opportunity/ies.
              </p>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="mt-4 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
              >
                Go to Dashboard
              </button>
            </div>
          )}

          {state === 'error' && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => { setState('idle'); setError(''); }}
                className="mt-4 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
