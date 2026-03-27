import Papa from 'papaparse';
import { detectHeaderRow } from './detectHeaderRow';
import { mapColumns, type ColumnMapping } from './columnMapper';
import { parseCurrency, parsePercentage, parseDate, parseBoolean, parseInteger } from './formatters';

export interface ParsedRow {
  account_name: string;
  opportunity_name: string;
  owner: string;
  deal_size: number | null;
  stage: string | null;
  close_date: string | null;
  probability: number | null;
  next_step: string | null;
  lead_source: string | null;
  type: string | null;
  age: number | null;
  created_date: string | null;
  renewal: boolean | null;
  fiscal_period: string | null;
  metadata: Record<string, string> | null;
}

export interface ParseResult {
  rows: ParsedRow[];
  warnings: string[];
  sellers: string[];
  accounts: string[];
  totalPipelineValue: number;
}

export function parseCSV(csvText: string): ParseResult {
  // Strip BOM
  const text = csvText.replace(/^\uFEFF/, '');

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: true,
  });

  if (!parsed.data || parsed.data.length === 0) {
    throw new ParseError('empty_file', 'The uploaded file contains no data');
  }

  // Detect header row
  const headerIndex = detectHeaderRow(parsed.data);
  if (headerIndex === -1) {
    throw new ParseError('no_header_found', 'Could not detect a header row in the CSV');
  }

  const headers = parsed.data[headerIndex];
  const dataRows = parsed.data.slice(headerIndex + 1);

  if (dataRows.length === 0) {
    throw new ParseError('no_data_rows', 'No data rows found after header detection');
  }

  const { mapped, unmapped } = mapColumns(headers);
  const warnings: string[] = [];

  // Check for required columns
  const hasOwner = mapped.some((m) => m.dbField === 'owner');
  const hasAccountName = mapped.some((m) => m.dbField === 'account_name');
  const hasOpportunityName = mapped.some((m) => m.dbField === 'opportunity_name');

  if (!hasOpportunityName) {
    throw new ParseError('no_header_found', 'CSV must contain an Opportunity Name column');
  }

  if (!hasOwner) {
    throw new ParseError('missing_owner_column', "CSV must contain an 'Opportunity Owner' column. Re-export from Salesforce with this field included.");
  }

  const rows: ParsedRow[] = [];
  const sellerSet = new Set<string>();
  const accountSet = new Set<string>();
  const dealSizes: number[] = [];

  for (const dataRow of dataRows) {
    // Skip completely empty rows
    if (dataRow.every((cell) => !cell.trim())) continue;

    const row = mapRowToFields(dataRow, mapped, unmapped);
    if (!row.opportunity_name) continue; // Skip rows without opportunity name

    if (!row.account_name) {
      row.account_name = 'Unknown Account';
    }
    if (!row.owner) {
      row.owner = hasOwner ? 'Unassigned' : 'Unassigned';
    }

    rows.push(row);
    sellerSet.add(row.owner);
    accountSet.add(row.account_name);
    if (row.deal_size != null) {
      dealSizes.push(row.deal_size);
    }
  }

  if (rows.length === 0) {
    throw new ParseError('no_valid_rows', 'No valid data rows could be parsed from the CSV');
  }

  // Check for deal_size anomalies
  if (dealSizes.length > 0) {
    const sorted = [...dealSizes].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    if (median > 10000) {
      const smallDeals = dealSizes.filter((d) => d <= 100);
      if (smallDeals.length > 0) {
        warnings.push(`${smallDeals.length} deal(s) have values ≤$100 while median is $${median.toLocaleString()}. Verify these are correct.`);
      }
    }
  }

  const totalPipelineValue = dealSizes.reduce((sum, d) => sum + d, 0);

  return {
    rows,
    warnings,
    sellers: Array.from(sellerSet),
    accounts: Array.from(accountSet),
    totalPipelineValue,
  };
}

function mapRowToFields(
  dataRow: string[],
  mapped: ColumnMapping[],
  unmappedHeaders: string[]
): ParsedRow {
  const getValue = (field: string): string => {
    const col = mapped.find((m) => m.dbField === field);
    if (!col) return '';
    return (dataRow[col.csvIndex] || '').trim();
  };

  // Build metadata from unmapped columns
  let metadata: Record<string, string> | null = null;
  if (unmappedHeaders.length > 0) {
    const metaObj: Record<string, string> = {};
    let count = 0;
    let size = 0;
    for (const header of unmappedHeaders) {
      if (count >= 20) break;
      const idx = mapped.length + unmappedHeaders.indexOf(header);
      const val = (dataRow[idx] || '').trim();
      if (!val) continue;
      const entry = JSON.stringify({ [header]: val });
      if (size + entry.length > 4096) break;
      metaObj[header] = val;
      size += entry.length;
      count++;
    }
    if (Object.keys(metaObj).length > 0) {
      metadata = metaObj;
    }
  }

  return {
    account_name: getValue('account_name'),
    opportunity_name: getValue('opportunity_name'),
    owner: getValue('owner'),
    deal_size: parseCurrency(getValue('deal_size')),
    stage: getValue('stage') || null,
    close_date: parseDate(getValue('close_date')),
    probability: parsePercentage(getValue('probability')),
    next_step: getValue('next_step') || null,
    lead_source: getValue('lead_source') || null,
    type: getValue('type') || null,
    age: parseInteger(getValue('age')),
    created_date: parseDate(getValue('created_date')),
    renewal: getValue('renewal') ? parseBoolean(getValue('renewal')) : null,
    fiscal_period: getValue('fiscal_period') || null,
    metadata,
  };
}

export class ParseError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'ParseError';
  }
}
