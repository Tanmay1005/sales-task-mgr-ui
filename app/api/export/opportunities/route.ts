import { NextRequest } from 'next/server';
import { getSellerById } from '@/lib/database/sellers';
import { getOpportunitiesBySeller } from '@/lib/database/opportunities';
import { generateCSV, sanitizeFilename } from '@/lib/csv/exportCSV';
import { apiError } from '@/lib/errors';

export async function GET(request: NextRequest) {
  const sellerId = request.nextUrl.searchParams.get('seller_id');

  if (!sellerId) {
    return apiError(400, 'missing_parameter', 'seller_id query parameter is required');
  }

  const seller = getSellerById(sellerId);
  if (!seller) {
    return apiError(404, 'seller_not_found', 'Seller not found');
  }

  // Get all opportunities (no pagination for export)
  const { opportunities } = getOpportunitiesBySeller(sellerId, 1, 10000);
  const today = new Date().toISOString().split('T')[0];
  const filename = `opportunities-${sanitizeFilename(seller.name)}-${today}.csv`;

  const headers = [
    'Account Name', 'Opportunity Name', 'Deal Size', 'Stage',
    'Close Date', 'Probability', 'Next Step', 'Lead Source',
    'Type', 'Age', 'Created Date',
  ];

  const rows = opportunities.map((o) => [
    o.account_name,
    o.name,
    o.deal_size,
    o.stage,
    o.close_date,
    o.probability,
    o.next_step,
    o.lead_source,
    o.type,
    o.age,
    o.created_date,
  ]);

  const csv = generateCSV(headers, rows);

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
