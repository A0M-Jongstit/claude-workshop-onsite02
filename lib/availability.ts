import 'server-only';
import { db } from './db';
import { bangkokToday, maxBookableDate } from './time';
import {
  ATOMIC_TIME_SLOT_IDS,
  type AtomicTimeSlotId,
  type AvailabilityPayload,
  type SpotAvailability,
  type Zone
} from './parking';

interface SpotRow {
  id: string;
  zone: Zone;
  number: string;
}

interface HoldRow {
  spot_id: string;
  slot: AtomicTimeSlotId;
}

/**
 * Availability for one date: which of the three atomic slots each active Spot
 * still has free. Contains no personal data, so it is safe to serve publicly.
 *
 * Two plain selects combined in TypeScript — at 30 spots this is cheaper and
 * far easier to read than a grouped join, and it is never cached: on serverless
 * a cached copy would just be a confident lie.
 */
export async function getAvailability(date: string): Promise<AvailabilityPayload> {
  const supabase = db();

  const [spotsResult, holdsResult] = await Promise.all([
    supabase.from('spots').select('id, zone, number').eq('is_active', true).order('sort_order'),
    supabase.from('slot_holds').select('spot_id, slot').eq('date', date)
  ]);

  if (spotsResult.error) throw new Error(`Failed to read spots: ${spotsResult.error.message}`);
  if (holdsResult.error) throw new Error(`Failed to read slot holds: ${holdsResult.error.message}`);

  const held = new Set((holdsResult.data as HoldRow[]).map((h) => `${h.spot_id}|${h.slot}`));

  const spots: SpotAvailability[] = (spotsResult.data as SpotRow[]).map((spot) => ({
    id: spot.id,
    zone: spot.zone,
    number: spot.number,
    available: {
      morning: !held.has(`${spot.id}|morning`),
      afternoon: !held.has(`${spot.id}|afternoon`),
      evening: !held.has(`${spot.id}|evening`)
    }
  }));

  const summary = { free: 0, partial: 0, full: 0 };
  for (const spot of spots) {
    const freeCount = ATOMIC_TIME_SLOT_IDS.filter((id) => spot.available[id]).length;
    if (freeCount === ATOMIC_TIME_SLOT_IDS.length) summary.free++;
    else if (freeCount === 0) summary.full++;
    else summary.partial++;
  }

  return { date, today: bangkokToday(), maxDate: maxBookableDate(), spots, summary };
}
