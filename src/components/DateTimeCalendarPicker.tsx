import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { TIME_SLOTS } from '../data/seedData';
import { getTodayISO } from '../utils/format';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatTime24To12(time24: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time24.trim());
  if (!match) return time24;
  let hours = Number(match[1]);
  const minutes = match[2];
  if (hours < 0 || hours > 23 || Number(minutes) > 59) return time24;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${suffix}`;
}

export function parseTime12To24(time12: string): string {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time12.trim());
  if (!match) {
    if (/^\d{2}:\d{2}$/.test(time12.trim())) return time12.trim();
    return '10:30';
  }
  let hours = Number(match[1]);
  const minutes = match[2];
  const suffix = match[3].toUpperCase();
  if (suffix === 'PM' && hours < 12) hours += 12;
  if (suffix === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

function toIsoDate(year: number, monthZeroIdx: number, day: number): string {
  return `${year}-${String(monthZeroIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

interface DateTimeCalendarPickerProps {
  date: string;
  time: string;
  onDateChange: (newDate: string) => void;
  onTimeChange: (newTime: string) => void;
  minDate?: string;
  takenTimesForDate?: Set<string>;
  busyDates?: Set<string>;
  compact?: boolean;
}

export function DateTimeCalendarPicker({
  date,
  time,
  onDateChange,
  onTimeChange,
  minDate,
  takenTimesForDate = new Set<string>(),
  busyDates = new Set<string>(),
  compact = false,
}: DateTimeCalendarPickerProps) {
  const todayISO = getTodayISO();
  const effectiveMin = minDate || todayISO;

  const [viewYear, setViewYear] = useState(() => {
    const [y] = (date || todayISO).split('-').map(Number);
    return Number.isFinite(y) ? y : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const parts = (date || todayISO).split('-').map(Number);
    return Number.isFinite(parts[1]) ? parts[1] - 1 : new Date().getMonth();
  });

  // Sync visible calendar month whenever the user types or picks a date manually.
  useEffect(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) return;
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    if (m >= 0 && m <= 11) {
      setViewYear(y);
      setViewMonth(m);
    }
  }, [date]);

  const calendarCells = useMemo(() => {
    const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: ({ day: number; iso: string } | null)[] = [];
    for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const minMonthKey = effectiveMin.slice(0, 7);
  const currentMonthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const canGoPrev = currentMonthKey > minMonthKey;

  const customTimeValue24 = parseTime12To24(time);
  const isCustomTaken = takenTimesForDate.has(time);

  return (
    <div className={compact ? 'space-y-4' : 'grid md:grid-cols-12 gap-5 items-start'}>
      {/* Visual interactive month calendar */}
      <div
        className={`${
          compact ? '' : 'md:col-span-7'
        } rounded-xl border border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#1C1614] p-4 space-y-3`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-bold text-[#231714] dark:text-[#F5EFEA]">
            <Calendar className="w-4 h-4 text-[#E04843]" aria-hidden="true" />
            <span>
              {MONTHS[viewMonth]} {viewYear}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrevMonth}
              disabled={!canGoPrev}
              aria-label="Previous month"
              className="p-2 rounded-lg border border-[#E8E0DC] dark:border-[#3A2D28] hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A] disabled:opacity-35 disabled:cursor-not-allowed text-[#231714] dark:text-[#F5EFEA]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="p-2 rounded-lg border border-[#E8E0DC] dark:border-[#3A2D28] hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A] text-[#231714] dark:text-[#F5EFEA]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-1 text-[11px] font-semibold text-[#806F69] dark:text-[#A3938B]">
              {wd}
            </div>
          ))}
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} aria-hidden="true" />;
            }
            const disabled = cell.iso < effectiveMin;
            const selected = cell.iso === date;
            const isToday = cell.iso === todayISO;
            const hasBookings = busyDates.has(cell.iso);
            return (
              <button
                key={cell.iso}
                type="button"
                disabled={disabled}
                onClick={() => onDateChange(cell.iso)}
                aria-label={`Select ${cell.iso}`}
                aria-pressed={selected}
                className={`relative h-10 rounded-lg text-xs font-semibold tabular-nums transition-colors flex flex-col items-center justify-center ${
                  disabled
                    ? 'text-[#C9BDB8] dark:text-[#574842] cursor-not-allowed'
                    : selected
                      ? 'bg-[#E04843] text-white shadow-sm'
                      : isToday
                        ? 'border border-[#E04843] text-[#C53631] dark:text-[#F89C98] hover:bg-[#FDF0EF] dark:hover:bg-[#E04843]/15'
                        : 'text-[#231714] dark:text-[#EDE4DF] hover:bg-[#FAF7F5] dark:hover:bg-[#2A201D]'
                }`}
              >
                <span>{cell.day}</span>
                {hasBookings && !disabled && (
                  <span
                    className={`absolute bottom-1 w-1 h-1 rounded-full ${
                      selected ? 'bg-white' : 'bg-[#0F766E] dark:bg-[#2DD4BF]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-[#F0EAE7] dark:border-[#2E2420] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#665550] dark:text-[#B8A9A1]">
          <span>Tap any day on the calendar</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E] dark:bg-[#2DD4BF]" aria-hidden="true" />
            Stylist has bookings
          </span>
        </div>
      </div>

      {/* Manual date + preset slots + manual time input */}
      <div className={`${compact ? '' : 'md:col-span-5'} space-y-4`}>
        <div>
          <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1.5">
            Or Type / Pick Exact Date
          </label>
          <input
            type="date"
            required
            min={effectiveMin}
            value={date}
            onChange={(e) => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1C1614] text-sm tabular-nums text-[#231714] dark:text-[#F5EFEA]"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
            <span>Manual Preferred Time</span>
          </label>
          <input
            type="time"
            required
            value={customTimeValue24}
            onChange={(e) => {
              if (e.target.value) {
                onTimeChange(formatTime24To12(e.target.value));
              }
            }}
            className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1C1614] text-sm tabular-nums text-[#231714] dark:text-[#F5EFEA]"
          />
          <p
            className={`mt-1 text-[11px] ${
              isCustomTaken
                ? 'text-[#C53631] dark:text-[#F89C98] font-medium'
                : 'text-[#806F69] dark:text-[#A3938B]'
            }`}
          >
            {isCustomTaken
              ? `${time} is already reserved for this stylist. Please pick another time.`
              : `Selected time: ${time} (studio hours 8:30 AM – 7:30 PM)`}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#231714] dark:text-[#EDE4DF] mb-2">
            Quick Studio Time Slots
          </label>
          <div className={`grid ${compact ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
            {TIME_SLOTS.map((slot) => {
              const taken = takenTimesForDate.has(slot);
              const selected = time === slot && !taken;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={taken}
                  onClick={() => onTimeChange(slot)}
                  className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    taken
                      ? 'border-[#F0EAE7] dark:border-[#2C221E] bg-[#FAF7F5] dark:bg-[#1B1513] text-[#B5A7A2] dark:text-[#5F5049] line-through cursor-not-allowed'
                      : selected
                        ? 'border-[#231714] dark:border-[#E04843] bg-[#231714] dark:bg-[#E04843] text-white'
                        : 'border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1C1614] text-[#231714] dark:text-[#EDE4DF] hover:border-[#231714] dark:hover:border-[#C5B8B1]'
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
