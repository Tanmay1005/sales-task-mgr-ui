import { NextResponse } from 'next/server';
import { getAllSellers } from '@/lib/db/sellers';

export function GET() {
  const sellers = getAllSellers();
  return NextResponse.json({ sellers });
}
