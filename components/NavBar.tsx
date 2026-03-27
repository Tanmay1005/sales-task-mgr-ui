'use client';

import Link from 'next/link';
import { SellerDropdown } from './SellerDropdown';
import type { Seller } from '@/lib/schemas';

interface NavBarProps {
  sellers: Seller[];
  selectedSellerId: string | null;
}

export function NavBar({ sellers, selectedSellerId }: NavBarProps) {
  return (
    <nav aria-label="Main navigation" className="bg-white border-b border-gray-200 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-lg font-semibold text-gray-900 hover:text-blue-600 transition-colors"
          >
            Sales Task Manager
          </Link>
          {sellers.length > 0 && selectedSellerId && (
            <div className="flex items-center gap-4">
              <SellerDropdown sellers={sellers} selectedId={selectedSellerId} />
              <Link
                href={`/sellers/${selectedSellerId}/opportunities`}
                className="text-sm text-gray-600 hover:text-gray-900 transition-colors"
              >
                Opportunities
              </Link>
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            Import CSV
          </Link>
        </div>
      </div>
    </nav>
  );
}
