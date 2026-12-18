import React, { useMemo, useState } from 'react';
import { Calendar, Star, X } from 'lucide-react';
import { TIME_SLOTS } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { Appointment } from '../types';
import { formatDateShort, formatNaira, getTodayISO } from '../utils/format';

type FilterTab = 'all' | 'active' | 'completed' | 'cancelled';

const STATUS_LABELS: Record<Appointment['status'], string> = {
  pending: 'Pending confirmation',
  confirmed: 'Confirmed',
  reschedule_requested: 'Reschedule pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const PAY_LABELS: Record<Appointment['paymentStatus'], string> = {
  unpaid: 'Unpaid',
  deposit_pending: 'Payment awaiting confirmation',
  deposit_confirmed: '60% deposit confirmed',
  fully_paid: 'Paid in full',
  refund_requested: 'Refund requested (5% fee)',
  refunded: 'Refunded',
};

export function AppointmentsView() {
  const {
    currentUser,
    appointments,
    requestReschedule,
    cancelAppointment,
    submitReview,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<FilterTab>('all');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState(getTodayISO());
  const [newTime, setNewTime] = useState(TIME_SLOTS[0]);

  const [reviewTarget, setReviewTarget] = useState<Appointment | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.userId === currentUser?.id),
    [appointments, currentUser?.id],
  );

  const filtered = useMemo(() => {
    return myAppointments.filter((apt) => {
      if (tab === 'active') {
        return (
          apt.status === 'pending' ||
          apt.status === 'confirmed' ||
          apt.status === 'reschedule_requested'
        );
      }
      if (tab === 'completed') return apt.status === 'completed';
      if (tab === 'cancelled') return apt.status === 'cancelled';
      return true;
    });
  }, [myAppointments, tab]);

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    requestReschedule(rescheduleTarget.id, newDate, newTime);
    setRescheduleTarget(null);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !comment.trim()) return;
    submitReview({
      serviceId: reviewTarget.serviceId,
      stylistId: reviewTarget.stylistId,
      appointmentId: reviewTarget.id,
      rating,
      comment,
    });
    setReviewTarget(null);
    setComment('');
    setRating(5);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8E0DC]">
        <div>
          <h1 className="font-display text-4xl font-bold text-[#231714] tracking-tight">
            My Appointments
          </h1>
          <p className="mt-1.5 text-[15px] text-[#665550]">
            Track confirmations, request reschedules, cancel bookings, or share a service review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('book')}
          className="px-5 py-2.5 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 w-fit"
        >
          Book New Appointment
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'all' as FilterTab, label: `All (${myAppointments.length})` },
          { id: 'active' as FilterTab, label: 'Upcoming & Pending' },
          { id: 'completed' as FilterTab, label: 'Completed' },
          { id: 'cancelled' as FilterTab, label: 'Cancelled' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#231714] text-white'
                : 'bg-[#FAF7F5] text-[#665550] hover:text-[#231714]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#E8E0DC] rounded-xl bg-[#FAF7F5] p-12 text-center space-y-4">
          <Calendar className="w-8 h-8 text-[#C9BDB8] mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[#231714]">
              No appointments here yet
            </p>
            <p className="text-sm text-[#665550]">
              Book your next wig install, braid, or haircut and manage it effortlessly from here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('book')}
            className="px-5 py-2.5 rounded-lg bg-[#E04843] text-white text-xs font-semibold"
          >
            Schedule an Appointment
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((apt) => {
            const canModify = apt.status !== 'cancelled' && apt.status !== 'completed';
            const remaining = Math.max(0, apt.totalAmount - apt.amountPaidConfirmed);

            return (
              <div
                key={apt.id}
                className="border border-[#E8E0DC] rounded-xl bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665550]">
                      <span
                        className={`font-semibold ${
                          apt.status === 'confirmed' || apt.status === 'completed'
                            ? 'text-[#15803D]'
                            : apt.status === 'cancelled'
                              ? 'text-[#C53631]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {STATUS_LABELS[apt.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{PAY_LABELS[apt.paymentStatus]}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#231714]">
                      {apt.serviceName}
                      {apt.selectedTierLabel ? ` — ${apt.selectedTierLabel}` : ''}
                    </h2>
                    <p className="text-sm text-[#665550] tabular-nums">
                      Stylist: <strong className="text-[#231714]">{apt.stylistName}</strong> ·{' '}
                      {formatDateShort(apt.date)} at {apt.time}
                    </p>
                    {apt.catalogAddOnName && (
                      <p className="text-xs text-[#665550]">
                        Catalog add-on: {apt.catalogAddOnName} ({formatNaira(apt.catalogAddOnPrice)})
                      </p>
                    )}
                    {apt.status === 'reschedule_requested' &&
                      apt.requestedDate &&
                      apt.requestedTime && (
                        <p className="text-xs font-medium text-[#B45309] tabular-nums">
                          Requested new slot: {formatDateShort(apt.requestedDate)} at{' '}
                          {apt.requestedTime} (awaiting admin confirmation)
                        </p>
                      )}
                  </div>

                  <div className="md:text-right space-y-1 shrink-0 tabular-nums">
                    <p className="font-display text-xl font-bold text-[#231714]">
                      {formatNaira(apt.totalAmount)}
                    </p>
                    <p className="text-xs text-[#665550]">
                      60% Deposit: {formatNaira(apt.depositAmount)}
                    </p>
                    <p className="text-xs font-medium text-[#C53631]">
                      Remaining: {formatNaira(remaining)}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F0EAE7] flex flex-wrap items-center gap-2.5">
                  {canModify && remaining > 0 && apt.paymentStatus !== 'refund_requested' && (
                    <button
                      type="button"
                      onClick={() => navigate('payments')}
                      className="px-4 py-2 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors"
                    >
                      {apt.amountPaidConfirmed === 0 ? 'Pay 60% Deposit' : 'Pay 40% Balance'}
                    </button>
                  )}

                  {canModify && (
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(apt);
                        setNewDate(apt.date);
                        setNewTime(apt.time);
                      }}
                      className="px-4 py-2 rounded-lg border border-[#E8E0DC] hover:border-[#231714] text-[#231714] text-xs font-semibold transition-colors"
                    >
                      Reschedule
                    </button>
                  )}

                  {canModify && (
                    <button
                      type="button"
                      onClick={() => cancelAppointment(apt.id)}
                      className="px-4 py-2 rounded-lg border border-[#E8E0DC] hover:border-[#C53631] text-[#C53631] text-xs font-semibold transition-colors"
                    >
                      Cancel Appointment
                    </button>
                  )}

                  {(apt.amountPaidConfirmed > 0 || apt.paymentStatus === 'deposit_pending') &&
                    apt.paymentStatus !== 'refunded' &&
                    apt.paymentStatus !== 'refund_requested' && (
                      <button
                        type="button"
                        onClick={() => navigate('payments')}
                        className="px-4 py-2 rounded-lg border border-[#E8E0DC] hover:bg-[#FAF7F5] text-[#665550] text-xs font-semibold transition-colors"
                      >
                        Request Refund (5% fee)
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => {
                      setReviewTarget(apt);
                      setRating(5);
                      setComment('');
                    }}
                    className="px-4 py-2 rounded-lg border border-[#E8E0DC] hover:bg-[#FAF7F5] text-[#231714] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ml-auto"
                  >
                    <Star className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
                    Give Review
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#231714]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reschedule appointment"
        >
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-md bg-white rounded-xl border border-[#E8E0DC] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#231714]">
                  Reschedule Appointment
                </h2>
                <p className="text-xs text-[#665550] mt-1">
                  {rescheduleTarget.serviceName} with {rescheduleTarget.stylistName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-[#665550] hover:text-[#231714]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#231714] mb-1.5">
                  New Preferred Date
                </label>
                <input
                  type="date"
                  required
                  min={getTodayISO()}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E8E0DC] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#231714] mb-1.5">
                  New Preferred Time
                </label>
                <select
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E8E0DC] text-sm bg-white"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E8E0DC] text-xs font-semibold text-[#665550]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
              >
                Send Reschedule Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#231714]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Write a service review"
        >
          <form
            onSubmit={handleReviewSubmit}
            className="w-full max-w-md bg-white rounded-xl border border-[#E8E0DC] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#231714]">
                  Rate Your Service
                </h2>
                <p className="text-xs text-[#665550] mt-1">
                  {reviewTarget.serviceName} · Stylist {reviewTarget.stylistName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="text-[#665550] hover:text-[#231714]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#231714]">Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    className="p-1.5 rounded-lg hover:bg-[#FAF7F5]"
                    aria-label={`${num} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        num <= rating ? 'fill-[#E04843] text-[#E04843]' : 'text-[#D6CAC5]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#231714] mb-1.5">
                Your Review
              </label>
              <textarea
                rows={4}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share how your hairstyle turned out and your experience with the stylist..."
                className="w-full p-3.5 rounded-lg border border-[#E8E0DC] text-sm text-[#231714]"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E8E0DC] text-xs font-semibold text-[#665550]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
