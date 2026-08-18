'use client';

import { useState } from 'react';
import { errorMessageTh, formatDate, timeSlotLabel, type ReservationDetail } from '@/lib/parking';

interface LookupViewProps {
  onCancelled: (date: string) => void;
}

export default function LookupView({ onCancelled }: LookupViewProps) {
  const [ref, setRef] = useState('');
  const [phone, setPhone] = useState('');
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  const inputsValid = /^PK-[0-9]{4,}$/i.test(ref.trim()) && /^0[0-9]{9}$/.test(phone.trim());

  const search = async () => {
    if (!inputsValid || searching) return;
    setSearching(true);
    setError(null);
    setReservation(null);
    setCancelled(false);
    setConfirmingCancel(false);

    try {
      const response = await fetch('/api/reservations/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: ref.trim().toUpperCase(), phone: phone.trim() })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(errorMessageTh(payload?.error?.code));
        return;
      }
      setReservation(payload as ReservationDetail);
    } catch {
      setError(errorMessageTh('INTERNAL_ERROR'));
    } finally {
      setSearching(false);
    }
  };

  const cancel = async () => {
    if (!reservation || cancelling) return;
    setCancelling(true);
    setError(null);

    try {
      const response = await fetch(`/api/reservations/${encodeURIComponent(reservation.ref)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(errorMessageTh(payload?.error?.code));
        return;
      }
      setCancelled(true);
      setConfirmingCancel(false);
      setReservation({ ...reservation, cancelled: true, canCancel: false });
      onCancelled(reservation.date);
    } catch {
      setError(errorMessageTh('INTERNAL_ERROR'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <h2 className="mb-1 text-xl font-semibold">ตรวจสอบ / ยกเลิกการจอง</h2>
      <p className="mb-6 text-sm text-slate-400">
        กรอกรหัสการจองและเบอร์โทรศัพท์ที่ใช้จอง ต้องตรงกันทั้งคู่จึงจะเห็นข้อมูล
      </p>

      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-600">รหัสการจอง</label>
          <input
            type="text"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="เช่น PK-0001"
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-600">เบอร์โทรศัพท์</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') search();
            }}
            placeholder="เช่น 0812345678"
            maxLength={10}
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={search}
        disabled={!inputsValid || searching}
        className={`transition-step mt-6 w-full rounded-xl px-6 py-2.5 text-sm font-medium ${
          inputsValid && !searching
            ? 'bg-brand-600 text-white hover:bg-brand-700'
            : 'cursor-not-allowed bg-slate-200 text-slate-400'
        }`}
      >
        {searching ? 'กำลังค้นหา...' : 'ค้นหาการจอง'}
      </button>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {cancelled && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          ยกเลิกการจองเรียบร้อยแล้ว ช่องจอดนี้กลับมาว่างให้คนอื่นจองได้
        </div>
      )}

      {reservation && (
        <div className="mt-6">
          <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">รหัสการจอง</dt>
              <dd className="font-bold tracking-wider text-brand-700">{reservation.ref}</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="text-slate-400">ช่องจอด</dt>
              <dd className="font-semibold text-brand-700">{reservation.spotLabel}</dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">วันที่</dt>
              <dd className="font-medium">{formatDate(reservation.date)}</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="text-slate-400">ช่วงเวลา</dt>
              <dd className="font-medium">{timeSlotLabel(reservation.timeSlot)}</dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">ชื่อผู้จอง</dt>
              <dd className="font-medium">{reservation.name}</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="text-slate-400">สถานะ</dt>
              <dd className={`font-medium ${reservation.cancelled ? 'text-slate-400' : 'text-emerald-600'}`}>
                {reservation.cancelled ? 'ยกเลิกแล้ว' : 'ใช้งานอยู่'}
              </dd>
            </div>
          </dl>

          {reservation.canCancel && !confirmingCancel && (
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="transition-step mt-4 w-full rounded-xl border border-red-300 px-6 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              ยกเลิกการจองนี้
            </button>
          )}

          {reservation.canCancel && confirmingCancel && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="mb-3 text-sm text-red-700">
                ยืนยันการยกเลิก? ช่องจอดนี้จะกลับไปว่างและอาจถูกคนอื่นจองทันที
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(false)}
                  disabled={cancelling}
                  className="transition-step flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  ไม่ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  disabled={cancelling}
                  className={`transition-step flex-1 rounded-xl px-4 py-2 text-sm font-medium text-white ${
                    cancelling ? 'cursor-not-allowed bg-slate-400' : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {cancelling ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิก'}
                </button>
              </div>
            </div>
          )}

          {!reservation.cancelled && !reservation.canCancel && (
            <p className="mt-4 text-center text-xs text-slate-400">การจองนี้ผ่านไปแล้ว จึงไม่สามารถยกเลิกได้</p>
          )}
        </div>
      )}
    </div>
  );
}
