'use client';

import { useState } from 'react';
import { Booking, BookingForm, generateSpots, seedBookings } from '@/lib/parking';
import Header from './Header';
import BookingWizard from './BookingWizard';
import StatusView from './StatusView';

export type View = 'booking' | 'status';

interface FormErrors {
  name: boolean;
  phone: string;
}

interface LastBooking extends Booking {
  spotLabel: string;
}

const today = new Date().toISOString().split('T')[0];
const initialSpots = generateSpots();

function initialForm(): BookingForm {
  return { date: today, timeSlot: 'morning', spotId: null, name: '', phone: '' };
}

export default function ParkingApp() {
  const [view, setView] = useState<View>('booking');
  const [step, setStep] = useState(1);
  const [spots] = useState(initialSpots);
  const [bookings, setBookings] = useState<Booking[]>(() => seedBookings(today));
  const [lastBooking, setLastBooking] = useState<LastBooking | null>(null);
  const [form, setForm] = useState<BookingForm>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({ name: false, phone: '' });
  const [statusDate, setStatusDate] = useState(today);

  const resetForm = () => {
    setForm(initialForm());
    setErrors({ name: false, phone: '' });
    setStep(1);
  };

  const switchView = (v: View) => {
    setView(v);
    if (v === 'booking' && step === 4) resetForm();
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
    if (!nameError && !phoneError) setStep(3);
  };

  const confirmBooking = () => {
    const ref = 'PK-' + String(1000 + bookings.length + 1).slice(-4);
    const spot = spots.find((s) => s.id === form.spotId);
    const spotLabel = spot ? `โซน ${spot.zone} - ช่อง ${spot.number}` : '-';
    const booking: Booking = {
      id: 'b' + bookings.length,
      spotId: form.spotId as string,
      date: form.date,
      timeSlot: form.timeSlot,
      name: form.name.trim(),
      phone: form.phone.trim(),
      ref
    };
    setBookings((prev) => [...prev, booking]);
    setLastBooking({ ...booking, spotLabel });
    setStep(4);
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
            spots={spots}
            bookings={bookings}
            lastBooking={lastBooking}
            onGoToConfirm={goToConfirm}
            onConfirmBooking={confirmBooking}
            onResetForm={resetForm}
            onSwitchView={switchView}
          />
        )}
        {view === 'status' && (
          <StatusView statusDate={statusDate} onStatusDateChange={setStatusDate} spots={spots} bookings={bookings} />
        )}
      </main>
      <footer className="py-8 text-center text-xs text-slate-400">
        ระบบจำลองสำหรับสาธิต — ข้อมูลทั้งหมดเป็น Mock Data ไม่มีการเชื่อมต่อฐานข้อมูลจริง
      </footer>
    </div>
  );
}
