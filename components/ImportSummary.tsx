'use client';

import { useState, useEffect } from 'react';

interface ImportSummaryProps {
  summary: {
    import_token: string;
    created_at: string;
    sellers: number;
    accounts: number;
    opportunities: number;
    total_pipeline_value: number;
    warnings: string[];
    seller_names: string[];
  };
  onConfirm: () => void;
  onCancel: () => void;
  onExpired: () => void;
}

export function ImportSummary({ summary, onConfirm, onCancel, onExpired }: ImportSummaryProps) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const created = new Date(summary.created_at).getTime();
    const expiry = created + 10 * 60 * 1000;
    return Math.max(0, Math.floor((expiry - Date.now()) / 1000));
  });

  useEffect(() => {
    if (secondsLeft <= 0) {
      onExpired();
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [secondsLeft, onExpired]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Import Preview</h2>

      <table className="w-full mb-4">
        <caption className="sr-only">Import summary</caption>
        <tbody className="divide-y divide-gray-100">
          <tr>
            <td className="py-2 text-sm text-gray-600">Sellers</td>
            <td className="py-2 text-sm font-medium text-gray-900 text-right">{summary.sellers}</td>
          </tr>
          <tr>
            <td className="py-2 text-sm text-gray-600">Accounts</td>
            <td className="py-2 text-sm font-medium text-gray-900 text-right">{summary.accounts}</td>
          </tr>
          <tr>
            <td className="py-2 text-sm text-gray-600">Opportunities</td>
            <td className="py-2 text-sm font-medium text-gray-900 text-right">{summary.opportunities}</td>
          </tr>
          <tr>
            <td className="py-2 text-sm text-gray-600">Total Pipeline Value</td>
            <td className="py-2 text-sm font-medium text-gray-900 text-right">
              {summary.total_pipeline_value === 0
                ? '$0'
                : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(summary.total_pipeline_value)}
            </td>
          </tr>
        </tbody>
      </table>

      {summary.seller_names.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-gray-500 mb-1">Sellers detected:</p>
          <div className="flex flex-wrap gap-1">
            {summary.seller_names.map((name) => (
              <span key={name} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {summary.warnings.length > 0 && (
        <div className="mb-4 rounded-md bg-yellow-50 border border-yellow-200 p-3">
          {summary.warnings.map((w, i) => (
            <p key={i} className="text-sm text-yellow-800">{w}</p>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          Expires in {minutes}:{String(seconds).padStart(2, '0')}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            Confirm Import
          </button>
        </div>
      </div>
    </div>
  );
}
