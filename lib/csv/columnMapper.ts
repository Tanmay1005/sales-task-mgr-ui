// Frozen column mapping — maps CSV headers to database fields
const COLUMN_MAP: Record<string, string> = {
  'account name': 'account_name',
  'account': 'account_name',
  'company': 'account_name',
  'company name': 'account_name',
  'opportunity name': 'opportunity_name',
  'opportunity': 'opportunity_name',
  'deal name': 'opportunity_name',
  'opp name': 'opportunity_name',
  'opportunity owner': 'owner',
  'owner': 'owner',
  'seller': 'owner',
  'sales rep': 'owner',
  'rep': 'owner',
  'assigned to': 'owner',
  'amount': 'deal_size',
  'deal size': 'deal_size',
  'deal amount': 'deal_size',
  'value': 'deal_size',
  'opportunity amount': 'deal_size',
  'total amount': 'deal_size',
  'total opportunity amount': 'deal_size',
  'stage': 'stage',
  'sales stage': 'stage',
  'opportunity stage': 'stage',
  'close date': 'close_date',
  'expected close': 'close_date',
  'expected close date': 'close_date',
  'closing date': 'close_date',
  'probability': 'probability',
  'probability (%)': 'probability',
  'prob': 'probability',
  'win probability': 'probability',
  'next step': 'next_step',
  'next steps': 'next_step',
  'next action': 'next_step',
  'lead source': 'lead_source',
  'source': 'lead_source',
  'type': 'type',
  'opportunity type': 'type',
  'deal type': 'type',
  'age': 'age',
  'days open': 'age',
  'opportunity age': 'age',
  'created date': 'created_date',
  'date created': 'created_date',
  'create date': 'created_date',
  'renewal': 'renewal',
  'is renewal': 'renewal',
  'fiscal period': 'fiscal_period',
  'fiscal quarter': 'fiscal_period',
  'quarter': 'fiscal_period',
};

// Known keywords for header detection
export const KNOWN_KEYWORDS = new Set([
  'account name', 'account', 'company', 'opportunity name', 'opportunity',
  'opportunity owner', 'owner', 'seller', 'amount', 'deal size', 'stage',
  'close date', 'probability', 'next step', 'lead source', 'type', 'age',
  'created date', 'renewal', 'fiscal period',
]);

export interface ColumnMapping {
  csvIndex: number;
  csvHeader: string;
  dbField: string;
}

export function mapColumns(headers: string[]): { mapped: ColumnMapping[]; unmapped: string[] } {
  const mapped: ColumnMapping[] = [];
  const unmapped: string[] = [];

  for (let i = 0; i < headers.length; i++) {
    const header = headers[i].trim();
    const normalized = header.toLowerCase().replace(/[_\-]/g, ' ').replace(/\s+/g, ' ').trim();
    const dbField = COLUMN_MAP[normalized];

    if (dbField) {
      mapped.push({ csvIndex: i, csvHeader: header, dbField });
    } else {
      unmapped.push(header);
    }
  }

  return { mapped, unmapped };
}
