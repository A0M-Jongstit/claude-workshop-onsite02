// Framework-agnostic types and pure helpers. No React, no DOM, no Supabase.
//
// Note on what is NOT here any more: availability used to be computed in the
// browser by overlapping time ranges (`isAvailable`, `overlaps`, `slotRange`).
// Occupancy is now decided by the database, one row per atomic slot, with a
// unique constraint. See docs/adr/0001-atomic-slot-holds.md

export type Zone = 'A' | 'B' | 'C';

/** The three real, non-overlapping periods a day is divided into. */
export type AtomicTimeSlotId = 'morning' | 'afternoon' | 'evening';

/** What a Booker may choose. 'fullday' is sugar for all three atomic slots. */
export type TimeSlotId = AtomicTimeSlotId | 'fullday';

export interface TimeSlotOption {
  id: TimeSlotId;
  label: string;
  short: string;
  range: [number, number];
}

export interface SpotAvailability {
  id: string;
  zone: Zone;
  number: string;
  available: Record<AtomicTimeSlotId, boolean>;
}

export interface AvailabilitySummary {
  free: number;
  partial: number;
  full: number;
}

export interface AvailabilityPayload {
  date: string;
  today: string;
  maxDate: string;
  spots: SpotAvailability[];
  summary: AvailabilitySummary;
}

export interface BookingForm {
  date: string;
  timeSlot: TimeSlotId;
  spotId: string | null;
  name: string;
  phone: string;
}

export interface CreatedReservation {
  ref: string;
  date: string;
  timeSlot: TimeSlotId;
  spotId: string;
  spotLabel: string;
}

export interface ReservationDetail {
  ref: string;
  spotId: string;
  spotLabel: string;
  zone: Zone;
  date: string;
  timeSlot: TimeSlotId;
  name: string;
  phone: string;
  cancelled: boolean;
  canCancel: boolean;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'SLOT_IN_PAST'
  | 'DATE_TOO_FAR'
  | 'SPOT_UNAVAILABLE'
  | 'SLOT_TAKEN'
  | 'DAILY_LIMIT_REACHED'
  | 'NOT_FOUND'
  | 'CANNOT_CANCEL_PAST'
  | 'TOO_MANY_ATTEMPTS'
  | 'INTERNAL_ERROR';

export const ZONES: Zone[] = ['A', 'B', 'C'];

export const ATOMIC_TIME_SLOT_IDS: AtomicTimeSlotId[] = ['morning', 'afternoon', 'evening'];

export const TIME_SLOT_OPTIONS: TimeSlotOption[] = [
  { id: 'morning', label: 'ช่วงเช้า (08:00 - 12:00)', short: 'เช้า', range: [8, 12] },
  { id: 'afternoon', label: 'ช่วงบ่าย (12:00 - 16:00)', short: 'บ่าย', range: [12, 16] },
  { id: 'evening', label: 'ช่วงเย็น (16:00 - 20:00)', short: 'เย็น', range: [16, 20] },
  { id: 'fullday', label: 'เต็มวัน (08:00 - 20:00)', short: 'เต็มวัน', range: [8, 20] }
];

export const ATOMIC_TIME_SLOT_OPTIONS = TIME_SLOT_OPTIONS.filter((o) => o.id !== 'fullday');

// The API answers with a machine-readable code; the Thai wording lives here so
// that every view says the same thing. Never show an API `message` to a user.
export const ERROR_MESSAGES_TH: Record<string, string> = {
  VALIDATION_ERROR: 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
  SLOT_IN_PAST: 'ไม่สามารถจองย้อนหลังหรือช่วงเวลาที่ผ่านไปแล้ว',
  DATE_TOO_FAR: 'จองล่วงหน้าได้ไม่เกิน 14 วัน',
  SPOT_UNAVAILABLE: 'ช่องจอดนี้ปิดให้บริการชั่วคราว',
  SLOT_TAKEN: 'ช่องจอดนี้ถูกจองแล้ว กรุณาเลือกช่องอื่น',
  DAILY_LIMIT_REACHED: 'เบอร์นี้มีการจองในวันดังกล่าวแล้ว จองได้ 1 ช่องต่อวัน',
  NOT_FOUND: 'ไม่พบข้อมูลการจอง กรุณาตรวจสอบรหัสการจองและเบอร์โทรศัพท์',
  CANNOT_CANCEL_PAST: 'ไม่สามารถยกเลิกการจองที่ผ่านไปแล้ว',
  TOO_MANY_ATTEMPTS: 'ลองใหม่มากเกินไป กรุณารอสักครู่',
  INTERNAL_ERROR: 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'
};

export function errorMessageTh(code: string | undefined): string {
  return (code && ERROR_MESSAGES_TH[code]) || ERROR_MESSAGES_TH.INTERNAL_ERROR;
}

/**
 * Whether a Spot can be picked for the chosen Time Slot. A Full Day needs all
 * three atomic slots free. This drives button state only — the database is the
 * authority, and a race can still lose at write time with SLOT_TAKEN.
 */
export function isSpotAvailable(spot: SpotAvailability, timeSlot: TimeSlotId): boolean {
  if (timeSlot === 'fullday') return ATOMIC_TIME_SLOT_IDS.every((id) => spot.available[id]);
  return spot.available[timeSlot];
}

export function spotLabel(spot: Pick<SpotAvailability, 'zone' | 'number'> | undefined): string {
  return spot ? `โซน ${spot.zone} - ช่อง ${spot.number}` : '-';
}

export function timeSlotLabel(id: TimeSlotId | ''): string {
  const opt = TIME_SLOT_OPTIONS.find((o) => o.id === id);
  return opt ? opt.label : '-';
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
}
