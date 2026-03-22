/**
 * Design tokens — single source of truth for all visual values.
 * Import from here, never hardcode colors/spacing/typography.
 */

export const tokens = {
  colors: {
    gray: {
      50: '#f9fafb',
      100: '#f3f4f6',
      200: '#e5e7eb',
      300: '#d1d5db',
      400: '#9ca3af',
      500: '#6b7280',
      600: '#4b5563',
      700: '#374151',
      800: '#1f2937',
      900: '#111827',
    },
    primary: {
      50: '#eff6ff',
      100: '#dbeafe',
      200: '#bfdbfe',
      500: '#3b82f6',
      600: '#2563eb',
      700: '#1d4ed8',
      800: '#1e40af',
      900: '#1e3a8a',
    },
    success: {
      50: '#f0fdf4',
      100: '#d1fae5',
      600: '#16a34a',
      700: '#15803d',
      800: '#065f46',
    },
    warning: {
      50: '#fffbeb',
      100: '#fef3c7',
      600: '#d97706',
      700: '#b45309',
      800: '#92400e',
    },
    danger: {
      50: '#fef2f2',
      100: '#fee2e2',
      600: '#dc2626',
      700: '#b91c1c',
      800: '#991b1b',
    },
    white: '#ffffff',
    black: '#000000',
  },

  stage: {
    'Closed Won': { bg: '#d1fae5', text: '#065f46' },
    'Closed Lost': { bg: '#fee2e2', text: '#991b1b' },
    'Negotiation/Review': { bg: '#fef3c7', text: '#92400e' },
    'Proposal/Price Quote': { bg: '#dbeafe', text: '#1e40af' },
    'Qualification': { bg: '#e0e7ff', text: '#3730a3' },
    'Prospecting': { bg: '#f3f4f6', text: '#374151' },
    'Needs Analysis': { bg: '#fae8ff', text: '#86198f' },
    'Value Proposition': { bg: '#ecfdf5', text: '#065f46' },
    'Id. Decision Makers': { bg: '#fef9c3', text: '#854d0e' },
    'Perception Analysis': { bg: '#fff7ed', text: '#9a3412' },
    default: { bg: '#f3f4f6', text: '#374151' },
  } as Record<string, { bg: string; text: string }>,

  status: {
    open: { bg: '#dbeafe', text: '#1e40af' },
    in_progress: { bg: '#fef3c7', text: '#92400e' },
    completed: { bg: '#d1fae5', text: '#065f46' },
  } as Record<string, { bg: string; text: string }>,

  typography: {
    pageTitle: { fontSize: '1.5rem', fontWeight: 700 as const, lineHeight: '2rem' },
    sectionTitle: { fontSize: '1.125rem', fontWeight: 600 as const, lineHeight: '1.75rem' },
    cardTitle: { fontSize: '0.875rem', fontWeight: 600 as const, lineHeight: '1.25rem' },
    body: { fontSize: '0.875rem', fontWeight: 400 as const, lineHeight: '1.25rem' },
    caption: { fontSize: '0.75rem', fontWeight: 400 as const, lineHeight: '1rem' },
    label: { fontSize: '0.75rem', fontWeight: 500 as const, lineHeight: '1rem', letterSpacing: '0.05em', textTransform: 'uppercase' as const },
  },

  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.5rem',
    '2xl': '2rem',
  },

  radii: {
    sm: '0.25rem',
    md: '0.375rem',
    lg: '0.5rem',
    xl: '0.75rem',
    full: '9999px',
  },

  shadows: {
    sm: '0 1px 2px rgba(0,0,0,0.05)',
    md: '0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
    lg: '0 4px 6px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.06)',
  },

  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
  },
} as const;

/** Get stage colors with fallback to default */
export function getStageColors(stage: string | null): { bg: string; text: string } {
  if (!stage) return tokens.stage.default;
  return tokens.stage[stage] ?? tokens.stage.default;
}

/** Get status colors with fallback */
export function getStatusColors(status: string): { bg: string; text: string } {
  return tokens.status[status] ?? { bg: tokens.colors.gray[100], text: tokens.colors.gray[700] };
}
