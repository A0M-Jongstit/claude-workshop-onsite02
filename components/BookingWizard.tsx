'use client';

import {
  TIME_SLOT_OPTIONS,
  ZONES,
  formatDate,
  isSpotAvailable,
  spotLabel,
  timeSlotLabel,
  type BookingForm,
  type CreatedReservation,
  type SpotAvailability,
  type TimeSlotId
} from '@/lib/parking';
import type { View } from './ParkingApp';

const STEP_LABELS = ['วัน-เวลา', 'ข้อมูลผู้จอง', 'ยืนยัน'];

interface FormErrors {
  name: boolean;
  phone: string;
}

interface BookingWizardProps {
  step: number;
  setStep: (step: number) => void;
  form: BookingForm;
  setForm: (updater: (form: BookingForm) => BookingForm) => void;
  errors: FormErrors;
  today: string;
  maxDate: string;
  onDateChange: (date: string) => void;
  spots: SpotAvailability[];
  loading: boolean;
  availabilityError: string | null;
  submitting: boolean;
  submitError: string | null;
  lastReservation: CreatedReservation | null;
  onGoToConfirm: () => void;
  onConfirmBooking: () => void;
  onResetForm: () => void;
  onSwitchView: (view: View) => void;
}

export default function BookingWizard({
  step,
  setStep,
  form,
  setForm,
  errors,
  today,
  maxDate,
  onDateChange,
  spots,
  loading,
  availabilityError,
  submitting,
  submitError,
  lastReservation,
  onGoToConfirm,
  onConfirmBooking,
  onResetForm,
  onSwitchView
}: BookingWizardProps) {
  const spotsByZone = (zone: string) => spots.filter((s) => s.zone === zone);

  const selectedSpotLabel = () => spotLabel(spots.find((s) => s.id === form.spotId));

  const spotClass = (spot: SpotAvailability) => {
    if (!isSpotAvailable(spot, form.timeSlot)) return 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed';
    if (form.spotId === spot.id) return 'bg-brand-600 border-brand-600 text-white shadow-sm scale-105';
    return 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100 cursor-pointer';
  };

  const selectSpot = (spot: SpotAvailability) => {
    if (!isSpotAvailable(spot, form.timeSlot)) return;
    setForm((f) => ({ ...f, spotId: f.spotId === spot.id ? null : spot.id }));
  };

  return (
    <div>
      {/* Progress indicator */}
      {step <= 3 && (
        <div className="mb-8">
          <div className="mx-auto flex max-w-xl items-center justify-between">
            {STEP_LABELS.map((label, idx) => (
              <div key={idx} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center">
                  <div
                    className={`transition-step flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                      step > idx + 1
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : step === idx + 1
                          ? 'border-brand-600 bg-white text-brand-600'
                          : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {step > idx + 1 ? <span>✓</span> : <span>{idx + 1}</span>}
                  </div>
                  <span
                    className={`mt-1.5 w-20 text-center text-xs ${
                      step >= idx + 1 ? 'font-medium text-brand-700' : 'text-slate-400'
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {idx < STEP_LABELS.length - 1 && (
                  <div className={`mx-1 mb-5 h-0.5 flex-1 ${step > idx + 1 ? 'bg-brand-600' : 'bg-slate-200'}`}></div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 1: date/time + spot selection */}
      {step === 1 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-1 text-xl font-semibold">เลือกวัน เวลา และช่องจอด</h2>
          <p className="mb-6 text-sm text-slate-400">เลือกวันที่และช่วงเวลาที่ต้องการ จากนั้นเลือกช่องจอดที่ว่าง</p>

          {submitError && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {submitError}
            </div>
          )}
          {availabilityError && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              {availabilityError}
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-600">วันที่ต้องการจอด</label>
              <input
                type="date"
                value={form.date}
                min={today}
                max={maxDate}
                onChange={(e) => onDateChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-600">ช่วงเวลา</label>
              <select
                value={form.timeSlot}
                onChange={(e) => setForm((f) => ({ ...f, timeSlot: e.target.value as TimeSlotId, spotId: null }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500"
              >
                {TIME_SLOT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Legend */}
          <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded border border-emerald-400 bg-emerald-100"></span>
              ว่าง
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-slate-200"></span>
              ไม่ว่าง
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded border border-brand-600 bg-brand-600"></span>
              ที่เลือกอยู่
            </div>
          </div>

          {/* Zones */}
          <div className={`space-y-6 ${loading ? 'pointer-events-none opacity-50' : ''}`}>
            {ZONES.map((zone) => (
              <div key={zone}>
                <h3 className="mb-2 text-sm font-semibold text-slate-500">โซน {zone}</h3>
                <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                  {spotsByZone(zone).map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => selectSpot(spot)}
                      disabled={loading || !isSpotAvailable(spot, form.timeSlot)}
                      className={`transition-step flex aspect-square items-center justify-center rounded-lg border text-xs font-medium sm:text-sm ${spotClass(spot)}`}
                    >
                      <span>{spot.number}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!form.spotId}
              className={`transition-step rounded-xl px-6 py-2.5 text-sm font-medium ${
                form.spotId
                  ? 'bg-brand-600 text-white hover:bg-brand-700'
                  : 'cursor-not-allowed bg-slate-200 text-slate-400'
              }`}
            >
              ถัดไป: กรอกข้อมูล →
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: name/phone */}
      {step === 2 && (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-1 text-xl font-semibold">กรอกข้อมูลผู้จอง</h2>
          <p className="mb-6 text-sm text-slate-400">กรอกชื่อและเบอร์โทรศัพท์สำหรับติดต่อ</p>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-600">ชื่อ - นามสกุล</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="เช่น สมชาย ใจดี"
                className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500 ${
                  errors.name ? 'border-red-400' : 'border-slate-300 focus:border-brand-500'
                }`}
              />
              {errors.name && <p className="mt-1 text-xs text-red-500">กรุณากรอกชื่อ-นามสกุล</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-600">เบอร์โทรศัพท์</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="เช่น 0812345678"
                maxLength={10}
                className={`w-full rounded-xl border px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-brand-500 ${
                  errors.phone ? 'border-red-400' : 'border-slate-300 focus:border-brand-500'
                }`}
              />
              {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone}</p>}
            </div>
          </div>

          <div className="mt-8 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="transition-step rounded-xl px-5 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
            >
              ← ย้อนกลับ
            </button>
            <button
              type="button"
              onClick={onGoToConfirm}
              className="transition-step rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              ถัดไป: ยืนยันการจอง →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: confirm */}
      {step === 3 && (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="mb-1 text-xl font-semibold">ยืนยันการจอง</h2>
          <p className="mb-6 text-sm text-slate-400">กรุณาตรวจสอบข้อมูลก่อนยืนยัน</p>

          <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">ช่องจอด</dt>
              <dd className="font-semibold text-brand-700">{selectedSpotLabel()}</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="text-slate-400">วันที่</dt>
              <dd className="font-medium">{formatDate(form.date)}</dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">ช่วงเวลา</dt>
              <dd className="font-medium">{timeSlotLabel(form.timeSlot)}</dd>
            </div>
            <div className="flex justify-between px-4 py-3">
              <dt className="text-slate-400">ชื่อผู้จอง</dt>
              <dd className="font-medium">{form.name}</dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-4 py-3">
              <dt className="text-slate-400">เบอร์โทร</dt>
              <dd className="font-medium">{form.phone}</dd>
            </div>
          </dl>

          {submitError && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {submitError}
            </div>
          )}

          <div className="mt-8 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={submitting}
              className="transition-step rounded-xl px-5 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            >
              ← แก้ไขข้อมูล
            </button>
            <button
              type="button"
              onClick={onConfirmBooking}
              disabled={submitting}
              className={`transition-step rounded-xl px-6 py-2.5 text-sm font-medium text-white ${
                submitting ? 'cursor-not-allowed bg-slate-400' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {submitting ? 'กำลังบันทึก...' : '✓ ยืนยันการจอง'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: success */}
      {step === 4 && (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
            ✓
          </div>
          <h2 className="mb-1 text-xl font-semibold">จองที่จอดรถสำเร็จ!</h2>
          <p className="mb-6 text-sm text-slate-400">กรุณาเก็บรหัสการจองไว้เป็นหลักฐาน</p>

          <div className="mb-6 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
            <p className="mb-0.5 text-xs text-brand-500">รหัสการจอง</p>
            <p className="text-lg font-bold tracking-wider text-brand-700">{lastReservation?.ref}</p>
          </div>

          <dl className="mb-8 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-left text-sm">
            <div className="flex justify-between bg-slate-50 px-4 py-2.5">
              <dt className="text-slate-400">ช่องจอด</dt>
              <dd className="font-medium">{lastReservation?.spotLabel}</dd>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-slate-400">วันที่ / เวลา</dt>
              <dd className="font-medium">
                {lastReservation
                  ? `${formatDate(lastReservation.date)} · ${timeSlotLabel(lastReservation.timeSlot)}`
                  : ''}
              </dd>
            </div>
            <div className="flex justify-between bg-slate-50 px-4 py-2.5">
              <dt className="text-slate-400">ผู้จอง</dt>
              <dd className="font-medium">{form.name}</dd>
            </div>
          </dl>

          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onResetForm}
              className="transition-step rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium hover:bg-slate-50"
            >
              จองที่จอดคันใหม่
            </button>
            <button
              type="button"
              onClick={() => onSwitchView('status')}
              className="transition-step rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              ดูสถานะที่จอดรถทั้งหมด
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
