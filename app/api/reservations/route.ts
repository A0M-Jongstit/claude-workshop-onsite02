import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { createReservation } from '@/lib/reservations';
import { isValidDateString } from '@/lib/time';
import { jsonError, statusForCode } from '@/lib/http';
import { TIME_SLOT_OPTIONS, type TimeSlotId } from '@/lib/parking';

const VALID_SLOTS = TIME_SLOT_OPTIONS.map((o) => o.id);

interface ReservationBody {
  spotId?: unknown;
  date?: unknown;
  timeSlot?: unknown;
  name?: unknown;
  phone?: unknown;
}

/**
 * Re-validates everything the client already checked. This endpoint is reachable
 * by direct POST, not only through our wizard, so client-side validation counts
 * for nothing here.
 */
interface ValidReservation {
  spotId: string;
  date: string;
  timeSlot: TimeSlotId;
  name: string;
  phone: string;
}

type ValidationResult = { ok: true; value: ValidReservation } | { ok: false; reason: string };

function validate(body: ReservationBody): ValidationResult {
  const spotId = typeof body.spotId === 'string' ? body.spotId.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : '';
  const timeSlot = typeof body.timeSlot === 'string' ? body.timeSlot.trim() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (!/^[A-C][0-9]{1,2}$/.test(spotId)) return { ok: false, reason: 'spotId is not a spot identifier' };
  if (!isValidDateString(date)) return { ok: false, reason: 'date must be a real YYYY-MM-DD date' };
  if (!VALID_SLOTS.includes(timeSlot as TimeSlotId))
    return { ok: false, reason: `timeSlot must be one of ${VALID_SLOTS.join(', ')}` };
  if (name.length < 1 || name.length > 100) return { ok: false, reason: 'name must be 1-100 characters' };
  if (!/^0[0-9]{9}$/.test(phone)) return { ok: false, reason: 'phone must be 10 digits starting with 0' };

  return { ok: true, value: { spotId, date, timeSlot: timeSlot as TimeSlotId, name, phone } };
}

export async function POST(request: NextRequest) {
  let body: ReservationBody;
  try {
    body = await request.json();
  } catch {
    return jsonError('VALIDATION_ERROR', 'body must be JSON', 400);
  }

  const validated = validate(body);
  if (!validated.ok) return jsonError('VALIDATION_ERROR', validated.reason, 400);

  try {
    const result = await createReservation(validated.value);
    if (!result.ok)
      return jsonError(result.code, `create_reservation rejected: ${result.code}`, statusForCode(result.code));
    return NextResponse.json(result.reservation, { status: 201 });
  } catch (error) {
    console.error('POST /api/reservations failed', error);
    return jsonError('INTERNAL_ERROR', 'could not create reservation', 500);
  }
}
