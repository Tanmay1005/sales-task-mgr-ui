/**
 * Known Salesforce CSV column mappings and strong subset definition.
 * Source: REQ-003 column mapping table from SPEC.md.
 *
 * Each entry maps one or more CSV header names (case-insensitive, trimmed)
 * to an internal field path (e.g. "opportunity.deal_size").
 */

export type FieldMapping = {
  headers: string[];
  field: string;
  valueType: 'string' | 'currency' | 'percentage' | 'date' | 'boolean' | 'integer';
};

/** All known column mappings from REQ-003. */
export const KNOWN_MAPPINGS: FieldMapping[] = [
  {
    headers: ['account name'],
    field: 'account.name',
    valueType: 'string',
  },
  {
    headers: ['opportunity name'],
    field: 'opportunity.name',
    valueType: 'string',
  },
  {
    headers: [
      'total opportunity amount (converted)',
      'total opportunity amount',
      'tcv',
      'total contract value',
      'deal size',
      'amount',
    ],
    field: 'opportunity.deal_size',
    valueType: 'currency',
  },
  {
    headers: ['opportunity owner', 'owner', 'rep'],
    field: 'opportunity.owner',
    valueType: 'string',
  },
  {
    headers: ['stage', 'deal stage'],
    field: 'opportunity.stage',
    valueType: 'string',
  },
  {
    headers: ['close date', 'expected close date'],
    field: 'opportunity.close_date',
    valueType: 'date',
  },
  {
    headers: ['probability (%)', 'probability', 'win rate'],
    field: 'opportunity.probability',
    valueType: 'percentage',
  },
  {
    headers: ['next step'],
    field: 'opportunity.next_step',
    valueType: 'string',
  },
  {
    headers: ['lead source'],
    field: 'opportunity.lead_source',
    valueType: 'string',
  },
  {
    headers: ['type'],
    field: 'opportunity.type',
    valueType: 'string',
  },
  {
    headers: ['age (days)', 'age'],
    field: 'opportunity.age',
    valueType: 'integer',
  },
  {
    headers: ['created date'],
    field: 'opportunity.created_date',
    valueType: 'date',
  },
  {
    headers: ['renewal', 'is renewal'],
    field: 'opportunity.renewal',
    valueType: 'boolean',
  },
  {
    headers: ['fiscal period'],
    field: 'opportunity.fiscal_period',
    valueType: 'string',
  },
  {
    headers: ['opportunity id', 'sf opportunity id', 'salesforce id'],
    field: 'opportunity.sf_opportunity_id',
    valueType: 'string',
  },
];

/**
 * Strong subset: at least 1 match from this set is required for header detection.
 * These are unambiguous Salesforce column names unlikely to appear as generic metadata.
 */
export const STRONG_SUBSET: ReadonlySet<string> = new Set([
  'account name',
  'opportunity name',
  'opportunity owner',
  'amount',
  'close date',
]);

/** Strip Salesforce sort indicators and other trailing unicode artifacts from headers. */
function normalizeHeader(header: string): string {
  return header
    .replace(/[\u2191\u2193\u25B2\u25BC\u{1F53A}\u{1F53B}↑↓▲▼]/gu, '') // sort arrows
    .toLowerCase()
    .trim();
}

/** Build a lookup map: normalized header → FieldMapping. */
export function buildHeaderLookup(): Map<string, FieldMapping> {
  const map = new Map<string, FieldMapping>();
  for (const mapping of KNOWN_MAPPINGS) {
    for (const header of mapping.headers) {
      map.set(normalizeHeader(header), mapping);
    }
  }
  return map;
}

/** Check if a header string (normalized) is in the strong subset. */
export function isStrongHeader(header: string): boolean {
  return STRONG_SUBSET.has(normalizeHeader(header));
}

export { normalizeHeader };
