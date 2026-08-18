import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { lookupReservation } from '@/lib/reservations';
import { jsonError } from '@/lib/http';
import { clientKey, isRateLimited } from '@/lib/rate-limit';

// POST rather than GET on purpose: a booking reference and a phone number must
// not end up in a URL, a browser history entry, or a Vercel access log.

interface LookupBody {
  ref?: unknown;
  phone?: unknown;
}

export async function POST(request: NextRequest) {
  if (isRateLimited(`lookup:${clientKey(request)}`)) {
    return jsonError('TOO_MANY_ATTEMPTS', 'too many lookup attempts', 429);
  }

  let body: LookupBody;
  try {
    body = await request.json();
  } catch {
    return jsonError('VALIDATION_ERROR', 'body must be JSON', 400);
  }

  const ref = typeof body.ref === 'string' ? body.ref.trim().toUpperCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (!/^PK-[0-9]{4,}$/.test(ref)) return jsonError('VALIDATION_ERROR', 'ref must look like PK-0001', 400);
  if (!/^0[0-9]{9}$/.test(phone)) return jsonError('VALIDATION_ERROR', 'phone must be 10 digits starting with 0', 400);

  try {
    const reservation = await lookupReservation(ref, phone);
    // Same answer for "no such reference" and "wrong phone".
    if (!reservation) return jsonError('NOT_FOUND', 'no reservation matches that reference and phone', 404);
    return NextResponse.json(reservation);
  } catch (error) {
    console.error('POST /api/reservations/lookup failed', error);
    return jsonError('INTERNAL_ERROR', 'could not look up reservation', 500);
  }
}
