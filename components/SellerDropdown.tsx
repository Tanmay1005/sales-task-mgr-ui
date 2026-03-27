'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Seller } from '@/lib/schemas';

interface SellerDropdownProps {
  sellers: Seller[];
  selectedId: string | null;
}

export function SellerDropdown({ sellers, selectedId }: SellerDropdownProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = sellers.find((s) => s.id === selectedId);

  const handleSelect = useCallback(
    (sellerId: string) => {
      setIsOpen(false);
      try {
        localStorage.setItem('selectedSellerId', sellerId);
      } catch {
        // localStorage unavailable
      }
      router.push(`/sellers/${sellerId}`);
    },
    [router]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault();
          setIsOpen(true);
          setHighlightedIndex(0);
        }
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setHighlightedIndex((i) => Math.min(i + 1, sellers.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setHighlightedIndex((i) => Math.max(i - 1, 0));
          break;
        case 'Enter':
          e.preventDefault();
          if (highlightedIndex >= 0) {
            handleSelect(sellers[highlightedIndex].id);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setIsOpen(false);
          break;
      }
    },
    [isOpen, highlightedIndex, sellers, handleSelect]
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls="seller-listbox"
        aria-label="Select seller"
        className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
      >
        {selected?.name || 'Select seller'}
        <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <ul
          id="seller-listbox"
          role="listbox"
          className="absolute left-0 top-full z-10 mt-1 max-h-60 w-56 overflow-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg"
        >
          {sellers.map((seller, index) => (
            <li
              key={seller.id}
              role="option"
              aria-selected={seller.id === selectedId}
              className={`cursor-pointer px-3 py-2 text-sm ${
                index === highlightedIndex ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'
              } ${seller.id === selectedId ? 'font-medium' : ''}`}
              onClick={() => handleSelect(seller.id)}
              onMouseEnter={() => setHighlightedIndex(index)}
            >
              {seller.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
