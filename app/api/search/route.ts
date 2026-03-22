import { NextRequest, NextResponse } from 'next/server';
import { searchAll } from '@/lib/db/search';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q')?.trim();
  if (!q || q.length < 1) {
    return NextResponse.json({ results: [] });
  }
  const results = searchAll(q, 5);
  return NextResponse.json({ results });
}
