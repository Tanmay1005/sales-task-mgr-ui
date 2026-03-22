/**
 * Types for the CSV import upsert pipeline.
 */

export type ImportSummary = {
  accountsCreated: number;
  accountsUpdated: number;
  opportunitiesCreated: number;
  opportunitiesUpdated: number;
  totalDealValue: number;
  dedupMethod: 'id_based' | 'name_based' | 'mixed';
  errors: Array<{ rowIndex: number; reason: string }>;
  warnings: string[];
};

export type ImportRequest = {
  /** Parsed rows from the CSV parsing pipeline. */
  rows: Array<{
    rowIndex: number;
    fields: Record<string, unknown>;
    metadata: Record<string, string>;
  }>;
  /** Column mappings for audit trail. */
  columnMappings: Array<{
    csvHeader: string;
    mappedField: string | null;
    status: string;
  }>;
  /** Seller name to use when rows lack an opportunity.owner field. */
  defaultSellerName?: string;
  /** Original filename for import log. */
  filename?: string;
};
