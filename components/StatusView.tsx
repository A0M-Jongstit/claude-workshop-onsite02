'use client';

import { Booking, Spot, TIME_SLOT_OPTIONS, ZONES, isAvailable } from '@/lib/parking';

interface StatusViewProps {
  statusDate: string;
  onStatusDateChange: (date: string) => void;
  spots: Spot[];
  bookings: Booking[];
}

export default function StatusView({ statusDate, onStatusDateChange, spots, bookings }: StatusViewProps) {
  const spotsByZone = (zone: string) => spots.filter((s) => s.zone === zone);
  const partialSlots = TIME_SLOT_OPTIONS.filter((o) => o.id !== 'fullday');

  const statusSummary = () => {
    let free = 0;
    let partial = 0;
    let full = 0;
    spots.forEach((spot) => {
      const availCount = partialSlots.filter((o) => isAvailable(bookings, spot.id, statusDate, o.id)).length;
      if (availCount === partialSlots.length) free++;
      else if (availCount === 0) full++;
      else partial++;
    });
    return { free, partial, full };
  };

  const summary = statusSummary();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="mb-1 text-xl font-semibold">สถานะที่จอดรถทั้งหมด</h2>
          <p className="text-sm text-slate-400">ตรวจสอบความว่างของช่องจอดตามวันที่</p>
        </div>
        <input
          type="date"
          value={statusDate}
          onChange={(e) => onStatusDateChange(e.target.value)}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      {/* Summary cards */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{summary.free}</p>
          <p className="mt-0.5 text-xs text-emerald-500">ว่างทั้งวัน</p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{summary.partial}</p>
          <p className="mt-0.5 text-xs text-amber-500">ว่างบางช่วง</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-center">
          <p className="text-2xl font-bold text-slate-600">{summary.full}</p>
          <p className="mt-0.5 text-xs text-slate-500">เต็มทั้งวัน</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-emerald-400"></span>
          ว่าง
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-slate-300"></span>
          ไม่ว่าง
        </div>
      </div>

      <div className="space-y-6">
        {ZONES.map((zone) => (
          <div key={`status-${zone}`}>
            <h3 className="mb-2 text-sm font-semibold text-slate-500">โซน {zone}</h3>
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-xs text-slate-400">
                    <th className="w-16 px-1 py-1.5 text-left font-medium">ช่อง</th>
                    {partialSlots.map((opt) => (
                      <th key={opt.id} className="px-1 py-1.5 text-center font-medium">
                        {opt.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {spotsByZone(zone).map((spot) => (
                    <tr key={spot.id} className="border-t border-slate-100">
                      <td className="px-1 py-2 font-medium text-slate-600">{spot.number}</td>
                      {partialSlots.map((opt) => (
                        <td key={opt.id} className="px-1 py-2 text-center">
                          <span
                            className={`inline-block h-3 w-3 rounded-full ${
                              isAvailable(bookings, spot.id, statusDate, opt.id) ? 'bg-emerald-400' : 'bg-slate-300'
                            }`}
                          ></span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
