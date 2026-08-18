export type Zone = 'A' | 'B' | 'C';

export type TimeSlotId = 'morning' | 'afternoon' | 'evening' | 'fullday';

export interface Spot {
  id: string;
  zone: Zone;
  number: string;
}

export interface TimeSlotOption {
  id: TimeSlotId;
  label: string;
  short: string;
  range: [number, number];
}

export interface Booking {
  id: string;
  spotId: string;
  date: string;
  timeSlot: TimeSlotId;
  name: string;
  phone: string;
  ref: string;
}

export interface BookingForm {
  date: string;
  timeSlot: TimeSlotId;
  spotId: string | null;
  name: string;
  phone: string;
}

export const ZONES: Zone[] = ['A', 'B', 'C'];

export const TIME_SLOT_OPTIONS: TimeSlotOption[] = [
  { id: 'morning', label: 'ช่วงเช้า (08:00 - 12:00)', short: 'เช้า', range: [8, 12] },
  { id: 'afternoon', label: 'ช่วงบ่าย (12:00 - 16:00)', short: 'บ่าย', range: [12, 16] },
  { id: 'evening', label: 'ช่วงเย็น (16:00 - 20:00)', short: 'เย็น', range: [16, 20] },
  { id: 'fullday', label: 'เต็มวัน (08:00 - 20:00)', short: 'เต็มวัน', range: [8, 20] }
];

export function generateSpots(): Spot[] {
  const spots: Spot[] = [];
  ZONES.forEach((zone) => {
    for (let i = 1; i <= 10; i++) {
      spots.push({ id: zone + i, zone, number: zone + i });
    }
  });
  return spots;
}

export function seedBookings(today: string): Booking[] {
  const tomorrow = new Date(today + 'T00:00:00');
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  return [
    {
      id: 'seed1',
      spotId: 'A3',
      date: today,
      timeSlot: 'morning',
      name: 'สมชาย ใจดี',
      phone: '0891234567',
      ref: 'PK-0001'
    },
    {
      id: 'seed2',
      spotId: 'A3',
      date: today,
      timeSlot: 'afternoon',
      name: 'สมชาย ใจดี',
      phone: '0891234567',
      ref: 'PK-0001'
    },
    {
      id: 'seed3',
      spotId: 'B5',
      date: today,
      timeSlot: 'fullday',
      name: 'มานี รักเรียน',
      phone: '0823456789',
      ref: 'PK-0002'
    },
    {
      id: 'seed4',
      spotId: 'C8',
      date: today,
      timeSlot: 'evening',
      name: 'วิชัย ขยันงาน',
      phone: '0834567890',
      ref: 'PK-0003'
    },
    {
      id: 'seed5',
      spotId: 'A7',
      date: tomorrowStr,
      timeSlot: 'fullday',
      name: 'สุดา แสนดี',
      phone: '0845678901',
      ref: 'PK-0004'
    }
  ];
}

export function slotRange(timeSlotId: TimeSlotId): [number, number] {
  const opt = TIME_SLOT_OPTIONS.find((o) => o.id === timeSlotId);
  return opt ? opt.range : [0, 0];
}

export function overlaps(a: [number, number], b: [number, number]): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

export function isAvailable(bookings: Booking[], spotId: string, date: string, timeSlotId: TimeSlotId | ''): boolean {
  if (!date || !timeSlotId) return true;
  const targetRange = slotRange(timeSlotId);
  return !bookings.some((b) => b.spotId === spotId && b.date === date && overlaps(slotRange(b.timeSlot), targetRange));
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
