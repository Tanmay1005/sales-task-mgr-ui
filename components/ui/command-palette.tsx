'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { tokens } from '@/lib/design-tokens';

type SearchResult = {
  id: string;
  name: string;
  type: 'account' | 'opportunity' | 'task';
  subtitle: string;
  href: string;
};

const TYPE_ICONS: Record<string, string> = {
  account: '◑',
  opportunity: '◈',
  task: '☐',
};

const TYPE_LABELS: Record<string, string> = {
  account: 'Accounts',
  opportunity: 'Opportunities',
  task: 'Tasks',
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Cmd+K / Ctrl+K to open
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setResults([]);
      setActiveIndex(0);
    }
  }, [open]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results ?? []);
        setActiveIndex(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);
  }, [query]);

  const navigate = useCallback((href: string) => {
    setOpen(false);
    router.push(href);
  }, [router]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % Math.max(results.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      navigate(results[activeIndex].href);
    }
  }, [results, activeIndex, navigate]);

  if (!open) return null;

  // Group results by type
  const grouped = new Map<string, SearchResult[]>();
  for (const r of results) {
    const group = grouped.get(r.type) ?? [];
    group.push(r);
    grouped.set(r.type, group);
  }

  let flatIndex = 0;

  return (
    <>
      <div className="overlay" onClick={() => setOpen(false)} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        style={{
          position: 'fixed',
          top: '20%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '100%',
          maxWidth: '520px',
          backgroundColor: tokens.colors.white,
          borderRadius: tokens.radii.xl,
          boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
          zIndex: 60,
          overflow: 'hidden',
        }}
      >
        {/* Search Input */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
          borderBottom: `1px solid ${tokens.colors.gray[200]}`,
        }}>
          <span style={{ color: tokens.colors.gray[400], marginRight: tokens.spacing.sm, fontSize: '1rem' }}>⌘</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search accounts, deals, tasks..."
            aria-label="Search"
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: '1rem',
              color: tokens.colors.gray[900],
              backgroundColor: 'transparent',
            }}
          />
          <kbd style={{
            ...tokens.typography.caption,
            color: tokens.colors.gray[400],
            backgroundColor: tokens.colors.gray[100],
            padding: '0.125rem 0.375rem',
            borderRadius: tokens.radii.sm,
            border: `1px solid ${tokens.colors.gray[200]}`,
          }}>
            esc
          </kbd>
        </div>

        {/* Results */}
        <div style={{ maxHeight: '320px', overflowY: 'auto', padding: tokens.spacing.sm }}>
          {loading && query && (
            <div style={{ padding: tokens.spacing.lg, textAlign: 'center', color: tokens.colors.gray[400] }}>
              Searching...
            </div>
          )}

          {!loading && query && results.length === 0 && (
            <div style={{ padding: tokens.spacing.lg, textAlign: 'center', color: tokens.colors.gray[400] }}>
              No results for &ldquo;{query}&rdquo;
            </div>
          )}

          {!loading && Array.from(grouped.entries()).map(([type, items]) => (
            <div key={type}>
              <div style={{
                ...tokens.typography.label,
                color: tokens.colors.gray[400],
                padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
              }}>
                {TYPE_LABELS[type] ?? type}
              </div>
              {items.map((item) => {
                const idx = flatIndex++;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.href)}
                    className="transition-colors"
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: tokens.spacing.md,
                      padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                      border: 'none',
                      borderRadius: tokens.radii.md,
                      backgroundColor: isActive ? tokens.colors.primary[50] : 'transparent',
                      color: isActive ? tokens.colors.primary[800] : tokens.colors.gray[700],
                      cursor: 'pointer',
                      textAlign: 'left',
                      ...tokens.typography.body,
                    }}
                  >
                    <span style={{ fontSize: '1rem', width: '1.25rem', textAlign: 'center', opacity: 0.6 }}>
                      {TYPE_ICONS[item.type]}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.name}
                      </div>
                      <div style={{ ...tokens.typography.caption, color: tokens.colors.gray[400] }}>
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}

          {!query && (
            <div style={{ padding: tokens.spacing.lg, textAlign: 'center', color: tokens.colors.gray[400], ...tokens.typography.body }}>
              Type to search across all your data
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          display: 'flex',
          gap: tokens.spacing.lg,
          padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
          borderTop: `1px solid ${tokens.colors.gray[200]}`,
          ...tokens.typography.caption,
          color: tokens.colors.gray[400],
        }}>
          <span>↑↓ Navigate</span>
          <span>↵ Open</span>
          <span>esc Close</span>
        </div>
      </div>
    </>
  );
}
