'use client';

import { useCallback, useState } from 'react';
import { tokens } from '@/lib/design-tokens';
import { useToast } from '@/components/ui/toast';

type Props = {
  sellerId: string;
  opportunityCount: number;
  taskCount: number;
};

function ExportCard({
  title,
  description,
  count,
  href,
}: {
  title: string;
  description: string;
  count: number;
  href: string;
}) {
  const [downloading, setDownloading] = useState(false);
  const { toast } = useToast();

  const handleDownload = useCallback(async () => {
    if (count === 0) return;
    setDownloading(true);
    try {
      const res = await fetch(href);
      if (!res.ok) {
        toast('Export failed. Please try again.', 'error');
        setDownloading(false);
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const match = disposition.match(/filename="(.+?)"/);
      const filename = match?.[1] ?? 'export.csv';

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      toast(`Downloaded ${count.toLocaleString()} records`, 'success');
    } catch {
      toast('Network error during export.', 'error');
    } finally {
      setDownloading(false);
    }
  }, [href, count, toast]);

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing.md }}>
      <div>
        <h2 style={{ ...tokens.typography.cardTitle, color: tokens.colors.gray[900], margin: `0 0 ${tokens.spacing.xs}` }}>
          {title}
        </h2>
        <p style={{ ...tokens.typography.body, color: tokens.colors.gray[500], margin: 0 }}>
          {description}
        </p>
      </div>

      <div style={{ ...tokens.typography.caption, color: tokens.colors.gray[400] }}>
        {count.toLocaleString()} records
      </div>

      <button
        onClick={handleDownload}
        disabled={downloading || count === 0}
        className="btn-primary focus-ring"
        style={{
          alignSelf: 'flex-start',
          padding: `${tokens.spacing.sm} ${tokens.spacing.xl}`,
          cursor: downloading || count === 0 ? 'not-allowed' : 'pointer',
          opacity: downloading || count === 0 ? 0.5 : 1,
        }}
      >
        {downloading ? 'Downloading...' : count === 0 ? 'No Data' : 'Download CSV'}
      </button>
    </div>
  );
}

export function ExportCards({ sellerId, opportunityCount, taskCount }: Props) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: tokens.spacing.lg,
    }}>
      <ExportCard
        title="Export Opportunities"
        description="All opportunities with account info, deal size, stage, and dates."
        count={opportunityCount}
        href={`/api/export/opportunities?sellerId=${sellerId}`}
      />
      <ExportCard
        title="Export Tasks"
        description="All tasks with opportunity and account context."
        count={taskCount}
        href={`/api/export/tasks?sellerId=${sellerId}`}
      />
    </div>
  );
}
