/**
 * Human-readable labels for internal field paths.
 * Used by the import wizard to display friendly column names
 * instead of raw field paths like "opportunity.deal_size".
 */

/** Map from internal field path to human-readable label. */
export const FIELD_LABELS: Record<string, string> = {
  'account.name': 'Account Name',
  'opportunity.name': 'Opportunity Name',
  'opportunity.deal_size': 'Deal Size',
  'opportunity.owner': 'Opportunity Owner',
  'opportunity.stage': 'Stage',
  'opportunity.close_date': 'Close Date',
  'opportunity.probability': 'Probability',
  'opportunity.next_step': 'Next Step',
  'opportunity.lead_source': 'Lead Source',
  'opportunity.type': 'Type',
  'opportunity.age': 'Age (Days)',
  'opportunity.created_date': 'Created Date',
  'opportunity.renewal': 'Renewal',
  'opportunity.fiscal_period': 'Fiscal Period',
  'opportunity.sf_opportunity_id': 'Salesforce ID',
};

/** Get a human-readable label for a field path. Falls back to the raw path. */
export function getFieldLabel(fieldPath: string): string {
  return FIELD_LABELS[fieldPath] ?? fieldPath;
}
