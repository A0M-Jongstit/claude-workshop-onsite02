import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { cancelReservation } from '@/lib/reservations';
import { jsonError, statusForCode } from '@/lib/http';
import { clientKey, isRateLimited } from '@/lib/rate-limit';

interface CancelBody {
  phone?: unknown;
}

// `params` is a Promise in Next 16 — it must be awaited.
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ ref: string }> }) {
  if (isRateLimited(`cancel:${clientKey(request)}`)) {
    return jsonError('TOO_MANY_ATTEMPTS', 'too many cancel attempts', 429);
  }

  const { ref: rawRef } = await params;
  const ref = rawRef.trim().toUpperCase();

  let body: CancelBody;
  try {
    body = await request.json();
  } catch {
    return jsonError('VALIDATION_ERROR', 'body must be JSON with a phone', 400);
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (!/^PK-[0-9]{4,}$/.test(ref)) return jsonError('VALIDATION_ERROR', 'ref must look like PK-0001', 400);
  if (!/^0[0-9]{9}$/.test(phone)) return jsonError('VALIDATION_ERROR', 'phone must be 10 digits starting with 0', 400);

  try {
    const result = await cancelReservation(ref, phone);
    if (!result.ok)
      return jsonError(result.code, `cancel_reservation rejected: ${result.code}`, statusForCode(result.code));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/reservations/[ref] failed', error);
    return jsonError('INTERNAL_ERROR', 'could not cancel reservation', 500);
  }
}
