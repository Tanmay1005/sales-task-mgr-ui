'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useState } from 'react';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { tokens } from '@/lib/design-tokens';

type Seller = { id: string; name: string };

type SidebarProps = {
  sellers: Seller[];
  currentSellerId: string;
  currentSellerName: string;
};

const NAV_ITEMS = [
  { label: 'Dashboard', path: 'dashboard', icon: '▦' },
  { label: 'Accounts', path: 'accounts', icon: '◑' },
  { label: 'Import', path: '/import', icon: '↥', absolute: true },
  { label: 'Export', path: 'export', icon: '↧' },
];

export function Sidebar({ sellers, currentSellerId, currentSellerName }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useMediaQuery(tokens.breakpoints.md);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sellerDropdownOpen, setSellerDropdownOpen] = useState(false);

  function getHref(item: typeof NAV_ITEMS[number]) {
    if (item.absolute) return item.path;
    return `/sellers/${currentSellerId}/${item.path}`;
  }

  function isActive(item: typeof NAV_ITEMS[number]) {
    const href = getHref(item);
    return pathname === href || pathname.startsWith(href + '/');
  }

  const sidebarContent = (
    <aside
      style={{
        width: isMobile ? '100%' : '240px',
        minHeight: isMobile ? 'auto' : '100vh',
        backgroundColor: tokens.colors.white,
        borderRight: isMobile ? 'none' : `1px solid ${tokens.colors.gray[200]}`,
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* Seller Dropdown */}
      <div style={{ padding: tokens.spacing.lg, borderBottom: `1px solid ${tokens.colors.gray[200]}` }}>
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setSellerDropdownOpen(!sellerDropdownOpen)}
            className="focus-ring transition-colors hover-bg-gray-100"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
              backgroundColor: 'transparent',
              border: `1px solid ${tokens.colors.gray[200]}`,
              borderRadius: tokens.radii.md,
              cursor: 'pointer',
              ...tokens.typography.body,
              fontWeight: 600,
              color: tokens.colors.gray[900],
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {currentSellerName}
            </span>
            <span style={{ fontSize: '0.625rem', color: tokens.colors.gray[400], marginLeft: tokens.spacing.sm }}>
              {sellerDropdownOpen ? '▲' : '▼'}
            </span>
          </button>

          {sellerDropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                marginTop: tokens.spacing.xs,
                backgroundColor: tokens.colors.white,
                border: `1px solid ${tokens.colors.gray[200]}`,
                borderRadius: tokens.radii.lg,
                boxShadow: tokens.shadows.lg,
                zIndex: 20,
                overflow: 'hidden',
              }}
            >
              {sellers.map((seller) => {
                const isCurrentSeller = seller.id === currentSellerId;
                return (
                  <button
                    key={seller.id}
                    onClick={() => {
                      setSellerDropdownOpen(false);
                      if (!isCurrentSeller) {
                        router.push(`/sellers/${seller.id}/dashboard`);
                      }
                    }}
                    className="transition-colors hover-bg-gray-100"
                    style={{
                      width: '100%',
                      display: 'block',
                      padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                      textAlign: 'left',
                      border: 'none',
                      ...tokens.typography.body,
                      backgroundColor: isCurrentSeller ? tokens.colors.primary[50] : 'transparent',
                      color: isCurrentSeller ? tokens.colors.primary[600] : tokens.colors.gray[700],
                      fontWeight: isCurrentSeller ? 600 : 400,
                      cursor: isCurrentSeller ? 'default' : 'pointer',
                    }}
                  >
                    {seller.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Nav Links */}
      <nav style={{ padding: tokens.spacing.sm, flex: 1 }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <a
              key={item.path}
              href={getHref(item)}
              onClick={(e) => {
                e.preventDefault();
                setMobileOpen(false);
                router.push(getHref(item));
              }}
              className="transition-colors hover-bg-gray-100 focus-ring"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: tokens.spacing.md,
                padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                borderRadius: tokens.radii.md,
                marginBottom: '2px',
                textDecoration: 'none',
                color: active ? tokens.colors.primary[600] : tokens.colors.gray[700],
                ...tokens.typography.body,
                backgroundColor: active ? tokens.colors.primary[50] : 'transparent',
                fontWeight: active ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: '1rem', width: '1.25rem', textAlign: 'center' }}>{item.icon}</span>
              <span>{item.label}</span>
            </a>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{
        padding: tokens.spacing.lg,
        borderTop: `1px solid ${tokens.colors.gray[200]}`,
        ...tokens.typography.caption,
        color: tokens.colors.gray[400],
      }}>
        Sales Task Manager
      </div>
    </aside>
  );

  // Mobile: hamburger + slide-in
  if (isMobile) {
    return (
      <>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${tokens.spacing.sm} ${tokens.spacing.lg}`,
          backgroundColor: tokens.colors.white,
          borderBottom: `1px solid ${tokens.colors.gray[200]}`,
        }}>
          <span style={{ ...tokens.typography.cardTitle, color: tokens.colors.gray[900] }}>
            {currentSellerName}
          </span>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="btn btn-ghost btn-icon focus-ring"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            style={{ fontSize: '1.25rem' }}
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
        {mobileOpen && (
          <>
            <div className="overlay" onClick={() => setMobileOpen(false)} />
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              bottom: 0,
              width: '280px',
              zIndex: 51,
              backgroundColor: tokens.colors.white,
              overflowY: 'auto',
            }}>
              {sidebarContent}
            </div>
          </>
        )}
      </>
    );
  }

  return sidebarContent;
}
