import 'server-only';
import { db } from './db';
import { maxAdvanceDays } from './time';
import { spotLabel, type ApiErrorCode, type CreatedReservation, type TimeSlotId, type Zone } from './parking';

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
