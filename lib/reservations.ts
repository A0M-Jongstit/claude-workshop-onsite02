import 'server-only';
import { db } from './db';
import { bangkokToday, maxAdvanceDays } from './time';
import {
  spotLabel,
  type ApiErrorCode,
  type CreatedReservation,
  type ReservationDetail,
  type TimeSlotId,
  type Zone
} from './parking';

export interface CreateReservationInput {
  spotId: string;
  date: string;
  timeSlot: TimeSlotId;
  name: string;
  phone: string;
}

export type CreateReservationResult = { ok: true; reservation: CreatedReservation } | { ok: false; code: ApiErrorCode };

interface FunctionRow {
  ok: boolean;
  code: string | null;
  ref: string | null;
}

/**
 * Creates a Reservation and its Slot Holds in one database call.
 *
 * All of the rules live in the `create_reservation` Postgres function: the past
 * date check, the advance limit, the per-phone cap, and the uniqueness of every
 * atomic slot. It has to be one call because supabase-js has no transactions,
 * and a Reservation whose Slot Holds failed to insert must not survive.
 */
export async function createReservation(input: CreateReservationInput): Promise<CreateReservationResult> {
  const supabase = db();

  const { data, error } = await supabase.rpc('create_reservation', {
    p_spot_id: input.spotId,
    p_date: input.date,
    p_slot: input.timeSlot,
    p_name: input.name,
    p_phone: input.phone,
    p_max_advance_days: maxAdvanceDays()
  });

  if (error) throw new Error(`create_reservation failed: ${error.message}`);

  const row = (data as FunctionRow[] | null)?.[0];
  if (!row) throw new Error('create_reservation returned no row');
  if (!row.ok || !row.ref) return { ok: false, code: (row.code ?? 'INTERNAL_ERROR') as ApiErrorCode };

  const { data: spot } = await supabase
    .from('spots')
    .select('zone, number')
    .eq('id', input.spotId)
    .maybeSingle<{ zone: Zone; number: string }>();

  return {
    ok: true,
    reservation: {
      ref: row.ref,
      date: input.date,
      timeSlot: input.timeSlot,
      spotId: input.spotId,
      spotLabel: spotLabel(spot ?? undefined)
    }
  };
}

interface ReservationRow {
  ref: string;
  spot_id: string;
  date: string;
  requested_slot: TimeSlotId;
  name: string;
  phone: string;
  cancelled_at: string | null;
  spots: { zone: Zone; number: string } | null;
}

/**
 * Finds a Reservation by Booking Reference *and* phone number. Both must match:
 * that pair is the whole of the ownership rule, since there are no accounts.
 *
 * Returns null for an unknown reference and for a reference with the wrong
 * phone. The caller must not distinguish the two — a different answer would
 * turn this into a way to discover which phone numbers hold a reservation.
 */
export async function lookupReservation(ref: string, phone: string): Promise<ReservationDetail | null> {
  const { data, error } = await db()
    .from('reservations')
    .select('ref, spot_id, date, requested_slot, name, phone, cancelled_at, spots(zone, number)')
    .eq('ref', ref)
    .eq('phone', phone)
    .maybeSingle<ReservationRow>();

  if (error) throw new Error(`lookupReservation failed: ${error.message}`);
  if (!data) return null;

  const cancelled = data.cancelled_at !== null;

  return {
    ref: data.ref,
    spotId: data.spot_id,
    spotLabel: spotLabel(data.spots ?? undefined),
    zone: data.spots?.zone ?? 'A',
    date: data.date,
    timeSlot: data.requested_slot,
    name: data.name,
    phone: data.phone,
    cancelled,
    canCancel: !cancelled && data.date >= bangkokToday()
  };
}

export type CancelReservationResult = { ok: true } | { ok: false; code: ApiErrorCode };

/**
 * Cancels a Reservation. The database function deletes the Slot Holds rather
 * than flagging them, which is what actually frees the Spot.
 */
export async function cancelReservation(ref: string, phone: string): Promise<CancelReservationResult> {
  const { data, error } = await db().rpc('cancel_reservation', { p_ref: ref, p_phone: phone });

  if (error) throw new Error(`cancel_reservation failed: ${error.message}`);

  const row = (data as { ok: boolean; code: string | null }[] | null)?.[0];
  if (!row) throw new Error('cancel_reservation returned no row');
  if (!row.ok) return { ok: false, code: (row.code ?? 'INTERNAL_ERROR') as ApiErrorCode };

  return { ok: true };
}
