'use client';

import type { View } from './ParkingApp';

interface HeaderProps {
  view: View;
  onSwitchView: (view: View) => void;
}

export default function Header({ view, onSwitchView }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-xl font-bold text-white shadow-sm">
            P
          </div>
          <div>
            <h1 className="text-lg leading-tight font-semibold text-slate-800">ระบบจองที่จอดรถ</h1>
            <p className="text-xs leading-tight text-slate-400">Smart Parking Booking</p>
          </div>
        </div>
        <nav className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onSwitchView('booking')}
            className={`transition-step rounded-lg px-3 py-2 text-sm font-medium sm:px-4 ${
              view === 'booking' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            จองที่จอดรถ
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('status')}
            className={`transition-step rounded-lg px-3 py-2 text-sm font-medium sm:px-4 ${
              view === 'status' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            สถานะที่จอดรถ
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('lookup')}
            className={`transition-step rounded-lg px-3 py-2 text-sm font-medium sm:px-4 ${
              view === 'lookup' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            ตรวจสอบการจอง
          </button>
        </nav>
      </div>
    </header>
  );
}
