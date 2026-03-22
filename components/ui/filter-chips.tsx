'use client';

import { tokens } from '@/lib/design-tokens';

type FilterChipsProps = {
  options: { value: string; label: string }[];
  selected: string;
  onChange: (value: string) => void;
  label?: string;
};

export function FilterChips({ options, selected, onChange, label = 'Filter' }: FilterChipsProps) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', gap: tokens.spacing.xs, flexWrap: 'wrap' }}>
      {options.map((opt) => {
        const isActive = opt.value === selected;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className="focus-ring transition-colors"
            aria-pressed={isActive}
            style={{
              padding: `${tokens.spacing.xs} ${tokens.spacing.md}`,
              ...tokens.typography.caption,
              fontWeight: isActive ? 600 : 400,
              color: isActive ? tokens.colors.primary[800] : tokens.colors.gray[600],
              backgroundColor: isActive ? tokens.colors.primary[50] : tokens.colors.white,
              border: `1px solid ${isActive ? tokens.colors.primary[200] : tokens.colors.gray[200]}`,
              borderRadius: tokens.radii.full,
              cursor: 'pointer',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
