import { getAllSellers, getSellerById } from '@/lib/db/sellers';
import { Sidebar } from '@/components/layout/sidebar';
import Link from 'next/link';
import { tokens } from '@/lib/design-tokens';

type Props = {
  children: React.ReactNode;
  params: Promise<{ sellerId: string }>;
};

export default async function SellerLayout({ children, params }: Props) {
  const { sellerId } = await params;
  const sellers = getAllSellers();
  const currentSeller = getSellerById(sellerId);

  if (!currentSeller) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.danger[800], marginBottom: tokens.spacing.sm }}>
          Seller not found
        </h1>
        <p style={{ color: tokens.colors.gray[500], marginBottom: tokens.spacing.lg }}>
          No seller matches the ID in the URL.
        </p>
        <Link href="/" className="btn btn-primary focus-ring">
          Go to home
        </Link>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar
        sellers={sellers}
        currentSellerId={sellerId}
        currentSellerName={currentSeller.name}
      />
      <main style={{ flex: 1, minWidth: 0, backgroundColor: tokens.colors.gray[50] }}>
        {children}
      </main>
    </div>
  );
}
