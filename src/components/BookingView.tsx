import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Star } from 'lucide-react';
import { TIME_SLOTS } from '../data/seedData';
import { useApp } from '../store/AppContext';
import {
  computeBalance40,
  computeDeposit60,
  formatDuration,
  formatNaira,
  formatPriceRange,
  getTodayISO,
} from '../utils/format';
import { DateTimeCalendarPicker } from './DateTimeCalendarPicker';
import { StudioImage } from './StudioImage';

export function BookingView() {
  const {
    services,
    catalog,
    stylists,
    appointments,
    bookingPrefill,
    clearBookingPrefill,
    createAppointment,
    getRecommendedStylist,
    navigate,
  } = useApp();

  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);
  const activeStylists = useMemo(() => stylists.filter((st) => st.active), [stylists]);

  const [serviceId, setServiceId] = useState(
    bookingPrefill.serviceId || activeServices[0]?.id || '',
  );
  const selectedService = activeServices.find((s) => s.id === serviceId) ?? activeServices[0];

  const [tierIndex, setTierIndex] = useState(0);
  const [catalogAddOnId, setCatalogAddOnId] = useState(bookingPrefill.catalogProductId || '');
  const [stylistId, setStylistId] = useState(bookingPrefill.stylistId || '');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(TIME_SLOTS[1]);
  const [balanceDueDate, setBalanceDueDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (bookingPrefill.serviceId) {
      setServiceId(bookingPrefill.serviceId);
      setTierIndex(0);
    }
    if (bookingPrefill.stylistId) {
      setStylistId(bookingPrefill.stylistId);
    }
    if (bookingPrefill.catalogProductId) {
      setCatalogAddOnId(bookingPrefill.catalogProductId);
    }
    clearBookingPrefill();
  }, [bookingPrefill, clearBookingPrefill]);

  const recommendedStylist = useMemo(
    () => (selectedService ? getRecommendedStylist(selectedService.category) : undefined),
    [selectedService, getRecommendedStylist],
  );

  useEffect(() => {
    if (!stylistId && recommendedStylist) {
      setStylistId(recommendedStylist.id);
    }
  }, [stylistId, recommendedStylist]);

  const selectedAddOn = catalog.find((p) => p.id === catalogAddOnId);
  const servicePrice = selectedService?.tiers?.length
    ? (selectedService.tiers[tierIndex]?.price ?? selectedService.priceMin)
    : (selectedService?.priceMin ?? 0);
  const selectedTierLabel = selectedService?.tiers?.[tierIndex]?.label;

  const totalAmount = servicePrice + (selectedAddOn?.price ?? 0);
  const depositAmount = computeDeposit60(totalAmount);
  const balanceAmount = computeBalance40(totalAmount);

  const takenSlots = useMemo(() => {
    return new Set(
      appointments
        .filter(
          (a) =>
            a.stylistId === stylistId &&
            a.date === date &&
            a.status !== 'cancelled',
        )
        .map((a) => a.time),
    );
  }, [appointments, stylistId, date]);

  const busyDates = useMemo(() => {
    return new Set(
      appointments
        .filter((a) => a.stylistId === stylistId && a.status !== 'cancelled')
        .map((a) => a.date),
    );
  }, [appointments, stylistId]);

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService || !stylistId || submitting) return;
    setSubmitting(true);
    try {
      const created = await createAppointment({
        serviceId: selectedService.id,
        tierIndex,
        catalogAddOnId: selectedAddOn?.id,
        stylistId,
        date,
        time,
        balanceDueDate,
        notes,
      });
      if (created) {
        navigate('payments');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!selectedService) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="font-display text-xl font-semibold text-[#231714] dark:text-[#F5EFEA]">
          No active services available right now.
        </p>
      </div>
    );
  }

  return (
    <div className="view-enter max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="mb-10 pb-6 border-b border-[#E8E0DC] dark:border-[#322723]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
          Book Appointment &amp; Schedule
        </h1>
        <p className="mt-1.5 text-[15px] text-[#665550] dark:text-[#B8A9A1]">
          Select your service, pick a recommended stylist, choose a date and time, and lock your
          chair with a 60% upfront deposit.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left booking configuration steps */}
        <div className="lg:col-span-8 space-y-10">
          {/* Step 1: Service */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
              01. Choose Your Service
            </h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {activeServices.map((svc) => {
                const selected = svc.id === selectedService.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      setServiceId(svc.id);
                      setTierIndex(0);
                      const rec = getRecommendedStylist(svc.category);
                      if (rec) setStylistId(rec.id);
                    }}
                    className={`flex items-center gap-3.5 p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-[#E04843] bg-[#FDF0EF] dark:bg-[#E04843]/15'
                        : 'border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#1C1614] hover:border-[#C9BDB8] dark:hover:border-[#514039]'
                    }`}
                  >
                    <StudioImage
                      src={svc.imageUrl}
                      alt={svc.name}
                      containerClassName="w-16 h-16 rounded-lg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#231714] dark:text-[#F5EFEA] truncate">
                        {svc.name}
                      </p>
                      <p className="text-xs text-[#665550] dark:text-[#B8A9A1] mt-0.5 tabular-nums">
                        {formatPriceRange(svc.priceMin, svc.priceMax)} ·{' '}
                        {formatDuration(svc.durationMins)}
                      </p>
                    </div>
                    {selected && (
                      <Check
                        className="w-4 h-4 text-[#E04843] dark:text-[#F89C98] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedService.tiers && selectedService.tiers.length > 0 && (
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA]">
                  Select Option Tier
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                  {selectedService.tiers.map((tier, idx) => (
                    <button
                      key={tier.label}
                      type="button"
                      onClick={() => setTierIndex(idx)}
                      className={`p-3.5 min-h-[44px] rounded-xl border text-left flex items-center justify-between gap-2 text-sm transition-colors ${
                        tierIndex === idx
                          ? 'border-[#231714] dark:border-[#E04843] bg-[#231714] dark:bg-[#E04843] text-white'
                          : 'border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#1C1614] text-[#231714] dark:text-[#F5EFEA] hover:border-[#C9BDB8] dark:hover:border-[#514039]'
                      }`}
                    >
                      <span className="font-medium">{tier.label}</span>
                      <span className="font-bold tabular-nums shrink-0">
                        {formatNaira(tier.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2">
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                Optional Hair or Product Add-On from Catalog
              </label>
              <select
                value={catalogAddOnId}
                onChange={(e) => setCatalogAddOnId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
              >
                <option value="">No catalog add-on</option>
                {catalog
                  .filter((p) => p.stock > 0)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatNaira(p.price)}
                    </option>
                  ))}
              </select>
            </div>
          </section>

          {/* Step 2: Recommended Stylists */}
          <section className="space-y-4 pt-6 border-t border-[#E8E0DC] dark:border-[#322723]">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
              <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                02. Pick a Stylist
              </h2>
              {recommendedStylist && (
                <p className="text-xs text-[#C53631] dark:text-[#F89C98] font-medium">
                  Recommended for {selectedService.category}: {recommendedStylist.name}
                </p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {activeStylists.map((stylist) => {
                const selected = stylist.id === stylistId;
                const isBestMatch = stylist.id === recommendedStylist?.id;
                return (
                  <button
                    key={stylist.id}
                    type="button"
                    onClick={() => setStylistId(stylist.id)}
                    className={`flex items-start gap-3.5 p-3.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-[#E04843] bg-[#FDF0EF] dark:bg-[#E04843]/15'
                        : 'border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#1C1614] hover:border-[#C9BDB8] dark:hover:border-[#514039]'
                    }`}
                  >
                    <StudioImage
                      src={stylist.imageUrl}
                      alt={stylist.name}
                      containerClassName="w-16 h-16 rounded-lg shrink-0"
                      className="object-top"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#231714] dark:text-[#F5EFEA] truncate">
                          {stylist.name}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums shrink-0 text-[#231714] dark:text-[#F5EFEA]">
                          <Star
                            className="w-3 h-3 fill-[#E04843] text-[#E04843]"
                            aria-hidden="true"
                          />
                          {stylist.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">{stylist.title}</p>
                      <p className="text-[11px] text-[#806F69] dark:text-[#A3938B]">
                        {stylist.specialties.join(' · ')}
                        {isBestMatch ? ' · Recommended match' : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Schedule Date & Time */}
          <section className="space-y-5 pt-6 border-t border-[#E8E0DC] dark:border-[#322723]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                03. Choose Date &amp; Time
              </h2>
              <p className="mt-1 text-xs text-[#665550] dark:text-[#B8A9A1]">
                Pick a day on the calendar or enter any exact date and time you prefer.
              </p>
            </div>

            <DateTimeCalendarPicker
              date={date}
              time={time}
              onDateChange={(nextDate) => {
                setDate(nextDate);
                if (balanceDueDate < nextDate) setBalanceDueDate(nextDate);
              }}
              onTimeChange={setTime}
              takenTimesForDate={takenSlots}
              busyDates={busyDates}
            />

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                  Schedule 40% Balance Payment Date
                </label>
                <input
                  type="date"
                  min={getTodayISO()}
                  max={date}
                  value={balanceDueDate}
                  onChange={(e) => setBalanceDueDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm tabular-nums text-[#231714] dark:text-[#F5EFEA]"
                />
              </div>
              <div className="flex items-end">
                <p className="text-xs text-[#665550] dark:text-[#B8A9A1] bg-[#FAF7F5] dark:bg-[#1A1412] border border-[#E8E0DC] dark:border-[#322723] rounded-xl px-3.5 py-2.5 w-full tabular-nums">
                  Your selected slot:{' '}
                  <strong className="text-[#231714] dark:text-[#F5EFEA]">{date}</strong> at{' '}
                  <strong className="text-[#231714] dark:text-[#F5EFEA]">{time}</strong>
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                Styling Notes (optional)
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share braid length preference, hair color, lace tone, or special requests..."
                className="w-full p-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
              />
            </div>
          </section>
        </div>

        {/* Right sticky booking summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-6 space-y-5">
          <div className="flex items-center gap-2 text-[#231714] dark:text-[#F5EFEA]">
            <Calendar className="w-4 h-4 text-[#E04843]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">Booking Summary</h2>
          </div>

          <div className="space-y-3 text-sm border-t border-b border-[#E8E0DC] dark:border-[#322723] py-4">
            <div className="flex justify-between gap-3">
              <span className="text-[#665550] dark:text-[#B8A9A1]">{selectedService.name}</span>
              <span className="font-semibold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                {formatNaira(servicePrice)}
              </span>
            </div>
            {selectedTierLabel && (
              <p className="text-xs text-[#806F69] dark:text-[#A3938B] -mt-2">{selectedTierLabel}</p>
            )}
            {selectedAddOn && (
              <div className="flex justify-between gap-3">
                <span className="text-[#665550] dark:text-[#B8A9A1] truncate">
                  {selectedAddOn.name}
                </span>
                <span className="font-semibold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                  {formatNaira(selectedAddOn.price)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-3 text-xs text-[#665550] dark:text-[#B8A9A1] pt-1">
              <span>Stylist</span>
              <span className="font-medium text-[#231714] dark:text-[#F5EFEA]">
                {activeStylists.find((s) => s.id === stylistId)?.name || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-xs text-[#665550] dark:text-[#B8A9A1]">
              <span>Date &amp; Time</span>
              <span className="font-medium text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                {date} · {time}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex justify-between text-sm">
              <span className="font-medium text-[#231714] dark:text-[#F5EFEA]">
                Total Service Cost
              </span>
              <span className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                {formatNaira(totalAmount)}
              </span>
            </div>
            <div className="flex justify-between text-sm bg-white dark:bg-[#140F0D] border border-[#E8E0DC] dark:border-[#322723] rounded-xl px-3.5 py-2.5">
              <span className="font-semibold text-[#C53631] dark:text-[#F89C98]">
                60% Upfront Deposit Due
              </span>
              <span className="font-bold text-[#C53631] dark:text-[#F89C98] tabular-nums">
                {formatNaira(depositAmount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-[#665550] dark:text-[#B8A9A1] px-1">
              <span>Remaining 40% Balance</span>
              <span className="font-semibold tabular-nums">{formatNaira(balanceAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 min-h-[44px] px-4 rounded-xl bg-[#E04843] hover:bg-[#C53631] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? 'Reserving slot...' : 'Reserve Slot & Pay 60% Deposit'}
          </button>

          <p className="text-[11px] text-[#665550] dark:text-[#B8A9A1] leading-relaxed">
            Need a refund later? Refunds are processed after admin confirmation with a standard{' '}
            <strong className="text-[#231714] dark:text-[#F5EFEA]">5% refund processing fee</strong>{' '}
            deducted.
          </p>
        </aside>
      </form>
    </div>
  );
}
