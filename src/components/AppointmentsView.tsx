import React, { useMemo, useState } from 'react';
import { Calendar, Star, X } from 'lucide-react';
import { TIME_SLOTS } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { Appointment } from '../types';
import { formatDateShort, formatNaira, getTodayISO } from '../utils/format';
import { DateTimeCalendarPicker } from './DateTimeCalendarPicker';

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

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const ok = await requestReschedule(rescheduleTarget.id, newDate, newTime);
    if (ok) {
      setRescheduleTarget(null);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !comment.trim()) return;
    const created = await submitReview({
      serviceId: reviewTarget.serviceId,
      stylistId: reviewTarget.stylistId,
      appointmentId: reviewTarget.id,
      rating,
      comment,
    });
    if (created) {
      setReviewTarget(null);
      setComment('');
      setRating(5);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E8E0DC] dark:border-[#322723]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
            My Appointments
          </h1>
          <p className="mt-1.5 text-[15px] text-[#665550] dark:text-[#B8A9A1]">
            Track confirmations, request reschedules, cancel bookings, or share a service review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('book')}
          className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 w-fit"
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
            className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#231714] dark:bg-[#E04843] text-white'
                : 'bg-[#FAF7F5] dark:bg-[#1C1614] border border-transparent dark:border-[#322723] text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-[#F5EFEA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-12 text-center space-y-4">
          <Calendar className="w-8 h-8 text-[#C9BDB8] dark:text-[#5C4B44] mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-[#231714] dark:text-[#F5EFEA]">
              No appointments here yet
            </p>
            <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
              Book your next wig install, braid, or haircut and manage it effortlessly from here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('book')}
            className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors"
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
                className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#665550] dark:text-[#B8A9A1]">
                      <span
                        className={`font-semibold ${
                          apt.status === 'confirmed' || apt.status === 'completed'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : apt.status === 'cancelled'
                              ? 'text-[#C53631] dark:text-[#F89C98]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                        }`}
                      >
                        {STATUS_LABELS[apt.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{PAY_LABELS[apt.paymentStatus]}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                      {apt.serviceName}
                      {apt.selectedTierLabel ? ` — ${apt.selectedTierLabel}` : ''}
                    </h2>
                    <p className="text-sm text-[#665550] dark:text-[#B8A9A1] tabular-nums">
                      Stylist:{' '}
                      <strong className="text-[#231714] dark:text-[#F5EFEA]">
                        {apt.stylistName}
                      </strong>{' '}
                      · {formatDateShort(apt.date)} at {apt.time}
                    </p>
                    {apt.catalogAddOnName && (
                      <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">
                        Catalog add-on: {apt.catalogAddOnName} ({formatNaira(apt.catalogAddOnPrice)})
                      </p>
                    )}
                    {apt.status === 'reschedule_requested' &&
                      apt.requestedDate &&
                      apt.requestedTime && (
                        <p className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D] tabular-nums">
                          Requested new slot: {formatDateShort(apt.requestedDate)} at{' '}
                          {apt.requestedTime} (awaiting admin confirmation)
                        </p>
                      )}
                  </div>

                  <div className="md:text-right space-y-1 shrink-0 tabular-nums">
                    <p className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                      {formatNaira(apt.totalAmount)}
                    </p>
                    <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">
                      60% Deposit: {formatNaira(apt.depositAmount)}
                    </p>
                    <p className="text-xs font-medium text-[#C53631] dark:text-[#F89C98]">
                      Remaining: {formatNaira(remaining)}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F0EAE7] dark:border-[#2E2420] flex flex-wrap items-center gap-2.5">
                  {canModify && remaining > 0 && apt.paymentStatus !== 'refund_requested' && (
                    <button
                      type="button"
                      onClick={() => navigate('payments')}
                      className="px-4 py-2 min-h-[40px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors"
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
                      className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] hover:border-[#231714] dark:hover:border-[#B8A9A1] text-[#231714] dark:text-[#F5EFEA] text-xs font-semibold transition-colors"
                    >
                      Reschedule
                    </button>
                  )}

                  {canModify && (
                    <button
                      type="button"
                      onClick={() => cancelAppointment(apt.id)}
                      className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] hover:border-[#C53631] dark:hover:border-[#F89C98] text-[#C53631] dark:text-[#F89C98] text-xs font-semibold transition-colors"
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
                        className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A] text-[#665550] dark:text-[#B8A9A1] text-xs font-semibold transition-colors"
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
                    className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A] text-[#231714] dark:text-[#F5EFEA] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors sm:ml-auto"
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
          className="fixed inset-0 z-50 bg-[#231714]/60 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reschedule appointment"
        >
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1C1614] rounded-2xl border border-[#E8E0DC] dark:border-[#322723] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                  Reschedule Appointment
                </h2>
                <p className="text-xs text-[#665550] dark:text-[#B8A9A1] mt-1">
                  {rescheduleTarget.serviceName} with {rescheduleTarget.stylistName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1.5 rounded-lg text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-[#F5EFEA]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <DateTimeCalendarPicker
              date={newDate}
              time={newTime}
              onDateChange={setNewDate}
              onTimeChange={setNewTime}
              compact
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] text-xs font-semibold text-[#665550] dark:text-[#B8A9A1]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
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
          className="fixed inset-0 z-50 bg-[#231714]/60 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Write a service review"
        >
          <form
            onSubmit={handleReviewSubmit}
            className="w-full max-w-md bg-white dark:bg-[#1C1614] rounded-2xl border border-[#E8E0DC] dark:border-[#322723] p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
                  Rate Your Service
                </h2>
                <p className="text-xs text-[#665550] dark:text-[#B8A9A1] mt-1">
                  {reviewTarget.serviceName} · Stylist {reviewTarget.stylistName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1.5 rounded-lg text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-[#F5EFEA]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA]">
                Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    className="p-1.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A]"
                    aria-label={`${num} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        num <= rating
                          ? 'fill-[#E04843] text-[#E04843]'
                          : 'text-[#D6CAC5] dark:text-[#4A3B36]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                Your Review
              </label>
              <textarea
                rows={4}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share how your hairstyle turned out and your experience with the stylist..."
                className="w-full p-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] text-xs font-semibold text-[#665550] dark:text-[#B8A9A1]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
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
