'use client';

import { useCallback, useState } from 'react';
import { errorMessageTh, type AvailabilityPayload, type BookingForm, type CreatedReservation } from '@/lib/parking';
import Header from './Header';
import BookingWizard from './BookingWizard';
import StatusView from './StatusView';
import LookupView from './LookupView';

export type View = 'booking' | 'status' | 'lookup';

interface FormErrors {
  name: boolean;
  phone: string;
}

interface ParkingAppProps {
  initialAvailability: AvailabilityPayload;
}

// Codes that mean "what you were looking at is out of date" — the wizard drops
// back to the spot grid and refetches instead of leaving a dead selection.
const SEND_BACK_TO_STEP_1 = ['SLOT_TAKEN', 'SPOT_UNAVAILABLE', 'SLOT_IN_PAST', 'DATE_TOO_FAR'];

async function fetchAvailability(date: string): Promise<AvailabilityPayload> {
  const response = await fetch(`/api/availability?date=${encodeURIComponent(date)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`availability request failed with ${response.status}`);
  return response.json();
}

/**
 * Holds one date's availability. Loading is driven by the events that change
 * the date, not by an effect — an effect here would set state during render and
 * cause a cascading re-render on every date change.
 */
function useAvailability(initial: AvailabilityPayload) {
  const [data, setData] = useState<AvailabilityPayload>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (target: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchAvailability(target));
    } catch {
      setError(errorMessageTh('INTERNAL_ERROR'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, loading, error, load };
}

export default function ParkingApp({ initialAvailability }: ParkingAppProps) {
  const { today, maxDate } = initialAvailability;

  const [view, setView] = useState<View>('booking');
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<BookingForm>(() => ({
    date: today,
    timeSlot: 'morning',
    spotId: null,
    name: '',
    phone: ''
  }));
  const [errors, setErrors] = useState<FormErrors>({ name: false, phone: '' });
  const [statusDate, setStatusDate] = useState(today);
  const [lastReservation, setLastReservation] = useState<CreatedReservation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const booking = useAvailability(initialAvailability);
  const status = useAvailability(initialAvailability);

  const changeBookingDate = (date: string) => {
    setForm((f) => ({ ...f, date, spotId: null }));
    booking.load(date);
  };

  const changeStatusDate = (date: string) => {
    setStatusDate(date);
    status.load(date);
  };

  const resetForm = () => {
    setForm({ date: today, timeSlot: 'morning', spotId: null, name: '', phone: '' });
    setErrors({ name: false, phone: '' });
    setSubmitError(null);
    setStep(1);
    if (booking.data.date !== today) booking.load(today);
  };

  // A cancellation frees a Spot, so any grid showing that date is now wrong.
  const handleCancelled = (date: string) => {
    if (booking.data.date === date) booking.load(date);
    if (status.data.date === date) status.load(date);
  };

  const switchView = (next: View) => {
    setView(next);
    if (next === 'booking' && step === 4) resetForm();
  };

  const goToConfirm = () => {
    const nameError = !form.name.trim();
    let phoneError = '';
    if (!form.phone.trim()) {
      phoneError = 'กรุณากรอกเบอร์โทรศัพท์';
    } else if (!/^0[0-9]{9}$/.test(form.phone.trim())) {
      phoneError = 'เบอร์โทรต้องเป็นตัวเลข 10 หลัก เริ่มต้นด้วย 0';
    }
    setErrors({ name: nameError, phone: phoneError });
    if (!nameError && !phoneError) {
      setSubmitError(null);
      setStep(3);
    }
  };

  const confirmBooking = async () => {
    if (!form.spotId || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotId: form.spotId,
          date: form.date,
          timeSlot: form.timeSlot,
          name: form.name.trim(),
          phone: form.phone.trim()
        })
      });
      const payload = await response.json().catch(() => null);

      if (response.status === 201) {
        setLastReservation(payload as CreatedReservation);
        setStep(4);
        await booking.load(form.date);
        if (statusDate === form.date) await status.load(statusDate);
        return;
      }

      const code: string | undefined = payload?.error?.code;
      setSubmitError(errorMessageTh(code));
      if (code && SEND_BACK_TO_STEP_1.includes(code)) {
        setForm((f) => ({ ...f, spotId: null }));
        setStep(1);
        await booking.load(form.date);
      }
    } catch {
      setSubmitError(errorMessageTh('INTERNAL_ERROR'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Header view={view} onSwitchView={switchView} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {view === 'booking' && (
          <BookingWizard
            step={step}
            setStep={setStep}
            form={form}
            setForm={setForm}
            errors={errors}
            today={today}
            maxDate={maxDate}
            onDateChange={changeBookingDate}
            spots={booking.data.spots}
            loading={booking.loading}
            availabilityError={booking.error}
            submitting={submitting}
            submitError={submitError}
            lastReservation={lastReservation}
            onGoToConfirm={goToConfirm}
            onConfirmBooking={confirmBooking}
            onResetForm={resetForm}
            onSwitchView={switchView}
          />
        )}
        {view === 'status' && (
          <StatusView
            statusDate={statusDate}
            onStatusDateChange={changeStatusDate}
            availability={status.data}
            loading={status.loading}
            error={status.error}
          />
        )}
        {view === 'lookup' && <LookupView onCancelled={handleCancelled} />}
      </main>
      <footer className="py-8 text-center text-xs text-slate-400">
        ข้อมูลการจองถูกบันทึกในฐานข้อมูลจริง · จองได้ 1 ช่องต่อเบอร์ต่อวัน ล่วงหน้าไม่เกิน 14 วัน
      </footer>
    </div>
  );
}
