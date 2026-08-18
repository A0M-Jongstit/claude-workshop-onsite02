import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getAvailability } from '@/lib/availability';
import { bangkokToday, isValidDateString } from '@/lib/time';
import { jsonError } from '@/lib/http';

// Route handlers are uncached by default in Next 16 and must stay that way:
// availability changes on every reservation. Node runtime is the default and is
// what the database client needs — `runtime = 'edge'` is deprecated.

export async function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.get('date');
  const date = requested ?? bangkokToday();

  if (!isValidDateString(date)) {
    return jsonError('VALIDATION_ERROR', `date must be YYYY-MM-DD, got '${date}'`, 400);
  }

  try {
    return NextResponse.json(await getAvailability(date));
  } catch (error) {
    console.error('GET /api/availability failed', error);
    return jsonError('INTERNAL_ERROR', 'could not read availability', 500);
  }
}
