'use client';

import { useState } from 'react';

interface ExportButtonsProps {
  sellerId: string;
}

export function ExportButtons({ sellerId }: ExportButtonsProps) {
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleExport(type: 'tasks' | 'opportunities') {
    setDownloading(type);
    try {
      const res = await fetch(`/api/export/${type}?seller_id=${encodeURIComponent(sellerId)}`);
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition');
      const filenameMatch = disposition?.match(/filename="(.+)"/);
      const filename = filenameMatch?.[1] || `${type}-export.csv`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Silently handle - could add toast
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        aria-label="Export tasks as CSV"
        disabled={downloading === 'tasks'}
        onClick={() => handleExport('tasks')}
        className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        {downloading === 'tasks' ? 'Exporting...' : 'Export Tasks'}
      </button>
      <button
        type="button"
        aria-label="Export opportunities as CSV"
        disabled={downloading === 'opportunities'}
        onClick={() => handleExport('opportunities')}
        className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        {downloading === 'opportunities' ? 'Exporting...' : 'Export Opportunities'}
      </button>
    </div>
  );
}
