'use client';

import { useState, useEffect } from 'react';
import { tokens } from '@/lib/design-tokens';

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  debounceMs?: number;
};

export function SearchInput({ value, onChange, placeholder = 'Search...', label = 'Search', debounceMs = 200 }: SearchInputProps) {
  const [local, setLocal] = useState(value);

  useEffect(() => {
    setLocal(value);
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (local !== value) onChange(local);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [local, debounceMs, onChange, value]);

  return (
    <div style={{ position: 'relative' }}>
      <label className="sr-only" htmlFor="search-input">{label}</label>
      <span style={{
        position: 'absolute',
        left: tokens.spacing.md,
        top: '50%',
        transform: 'translateY(-50%)',
        color: tokens.colors.gray[400],
        fontSize: '0.875rem',
        pointerEvents: 'none',
      }}>
        ⌕
      </span>
      <input
        id="search-input"
        type="text"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        placeholder={placeholder}
        className="focus-ring transition-colors"
        style={{
          width: '100%',
          maxWidth: '320px',
          padding: `${tokens.spacing.sm} ${tokens.spacing.md} ${tokens.spacing.sm} 2rem`,
          border: `1px solid ${tokens.colors.gray[200]}`,
          borderRadius: tokens.radii.md,
          ...tokens.typography.body,
          color: tokens.colors.gray[900],
          backgroundColor: tokens.colors.white,
        }}
      />
    </div>
  );
}
