import { NextRequest } from 'next/server';
import { getSellerById } from '@/lib/database/sellers';
import { getTasksForExport } from '@/lib/database/tasks';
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

  const tasks = getTasksForExport(sellerId);
  const today = new Date().toISOString().split('T')[0];
  const filename = `tasks-${sanitizeFilename(seller.name)}-${today}.csv`;

  const headers = ['Account Name', 'Opportunity Name', 'Deal Size', 'Task Title', 'Owner', 'Due Date', 'Status', 'Created At'];
  const rows = tasks.map((t) => [
    t.account_name,
    t.opportunity_name,
    t.deal_size,
    t.title,
    t.owner,
    t.due_date,
    t.status,
    t.created_at,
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
