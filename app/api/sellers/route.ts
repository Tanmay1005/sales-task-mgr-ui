import { NextResponse } from 'next/server';
import { getAllSellers } from '@/lib/database/sellers';

export async function GET() {
  try {
    const sellers = getAllSellers();
    return NextResponse.json(sellers);
  } catch (err) {
    return NextResponse.json(
      { error: 'internal_error', message: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}
