import { CurrencyDisplay } from './CurrencyDisplay';
import { DateDisplay } from './DateDisplay';
import type { Opportunity } from '@/lib/schemas';

interface OpportunityMetadataProps {
  opportunity: Opportunity & { account_name: string };
}

export function OpportunityMetadata({ opportunity }: OpportunityMetadataProps) {
  const fields = [
    { label: 'Deal Size', value: <CurrencyDisplay value={opportunity.deal_size} /> },
    { label: 'Stage', value: opportunity.stage || '—' },
    { label: 'Close Date', value: <DateDisplay value={opportunity.close_date} /> },
    { label: 'Probability', value: opportunity.probability != null ? `${Math.round(opportunity.probability * 100)}%` : '—' },
    { label: 'Next Step', value: opportunity.next_step || '—' },
    { label: 'Lead Source', value: opportunity.lead_source || '—' },
    { label: 'Type', value: opportunity.type || '—' },
    { label: 'Age', value: opportunity.age != null ? `${opportunity.age} days` : '—' },
    { label: 'Created Date', value: <DateDisplay value={opportunity.created_date} /> },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-3">
      {fields.map((field) => (
        <div key={field.label}>
          <dt className="text-xs font-medium text-gray-500 uppercase">{field.label}</dt>
          <dd className="mt-1 text-sm text-gray-900">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}
