import { getAllSellers, getSellerById } from '@/lib/database/sellers';
import { redirect } from 'next/navigation';
import { NavBar } from '@/components/NavBar';

export const dynamic = 'force-dynamic';

export default function SellerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { sellerId: string };
}) {
  const sellers = getAllSellers();
  const seller = getSellerById(params.sellerId);

  if (!seller && sellers.length > 0) {
    redirect(`/sellers/${sellers[0].id}`);
  }

  if (!seller) {
    redirect('/import');
  }

  return (
    <div className="min-h-screen">
      <NavBar sellers={sellers} selectedSellerId={params.sellerId} />
      <main className="max-w-7xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
