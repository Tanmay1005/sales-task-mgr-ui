'use client';

type Seller = {
  id: string;
  name: string;
};

type Props = {
  sellers: Seller[];
  selectedSellerId: string | null;
  onSelect: (sellerId: string) => void;
  isLoading: boolean;
};

/**
 * Dropdown for selecting a default seller when some CSV rows
 * have an empty Opportunity Owner. Shown in Step 2.
 */
export function DefaultSellerDropdown({ sellers, selectedSellerId, onSelect, isLoading }: Props) {
  return (
    <div
      style={{
        padding: '1rem',
        backgroundColor: '#fffbeb',
        border: '1px solid #fcd34d',
        borderRadius: '6px',
        marginTop: '1rem',
      }}
    >
      <label
        htmlFor="default-seller"
        style={{ display: 'block', fontWeight: 500, marginBottom: '0.5rem', color: '#92400e' }}
      >
        Some rows have no owner. Select a default seller:
      </label>

      {isLoading ? (
        <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: 0 }}>Loading sellers...</p>
      ) : sellers.length === 0 ? (
        <p style={{ color: '#6b7280', fontSize: '0.875rem', margin: 0 }}>
          No existing sellers found. Sellers will be created automatically from the CSV owner column during import.
        </p>
      ) : (
        <select
          id="default-seller"
          value={selectedSellerId ?? ''}
          onChange={(e) => onSelect(e.target.value)}
          style={{
            width: '100%',
            maxWidth: '320px',
            padding: '0.5rem',
            borderRadius: '4px',
            border: '1px solid #d1d5db',
            fontSize: '0.875rem',
          }}
        >
          <option value="">— Choose a seller —</option>
          {sellers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
