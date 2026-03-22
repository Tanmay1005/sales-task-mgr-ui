'use client';

import { useRouter } from 'next/navigation';

type Seller = {
  id: string;
  name: string;
};

export type SellerSelectorProps = {
  sellers: Seller[];
  currentSellerId: string;
};

/**
 * Persistent seller selector — renders as a horizontal nav bar.
 * Current seller is visually indicated with an active background.
 * Clicking a different seller navigates to their dashboard (URL is source of truth).
 */
export function SellerSelector({ sellers, currentSellerId }: SellerSelectorProps) {
  const router = useRouter();

  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '0.5rem 1rem',
        backgroundColor: '#f9fafb',
        borderBottom: '1px solid #e5e7eb',
      }}
    >
      <span
        style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color: '#6b7280',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          marginRight: '0.5rem',
        }}
      >
        Seller
      </span>
      {sellers.map((seller) => {
        const isActive = seller.id === currentSellerId;
        return (
          <button
            key={seller.id}
            onClick={() => {
              if (!isActive) {
                router.push(`/sellers/${seller.id}/dashboard`);
              }
            }}
            style={{
              padding: '0.375rem 0.75rem',
              fontSize: '0.875rem',
              fontWeight: isActive ? 600 : 400,
              color: isActive ? '#1e40af' : '#374151',
              backgroundColor: isActive ? '#dbeafe' : 'transparent',
              border: isActive ? '1px solid #93c5fd' : '1px solid transparent',
              borderRadius: '6px',
              cursor: isActive ? 'default' : 'pointer',
              transition: 'background-color 0.15s, color 0.15s',
            }}
          >
            {seller.name}
          </button>
        );
      })}
    </nav>
  );
}
