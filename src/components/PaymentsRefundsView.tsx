import React, { useMemo, useState } from 'react';
import { Building2, CreditCard, RotateCcw, Upload } from 'lucide-react';
import { STUDIO_BANK } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { PaymentMethod, PaymentType } from '../types';
import {
  compressImageFile,
  computeRefundBreakdown,
  formatDateShort,
  formatNaira,
  getTodayISO,
  isValidImageUrl,
} from '../utils/format';

type PayTab = 'make' | 'schedule' | 'refund';

export function PaymentsRefundsView() {
  const {
    currentUser,
    appointments,
    payments,
    refunds,
    submitPayment,
    updateBalanceDueDate,
    requestRefund,
    navigate,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<PayTab>('make');

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.userId === currentUser?.id),
    [appointments, currentUser?.id],
  );
  const myPayments = useMemo(
    () => payments.filter((p) => p.userId === currentUser?.id),
    [payments, currentUser?.id],
  );
  const myRefunds = useMemo(
    () => refunds.filter((r) => r.userId === currentUser?.id),
    [refunds, currentUser?.id],
  );

  // Payment form state
  const payableAppointments = myAppointments.filter(
    (a) => a.status !== 'cancelled' && a.paymentStatus !== 'refunded' && a.amountPaidConfirmed < a.totalAmount,
  );
  const [selectedAptId, setSelectedAptId] = useState(payableAppointments[0]?.id || '');
  const selectedApt =
    payableAppointments.find((a) => a.id === selectedAptId) ?? payableAppointments[0];

  const [paymentType, setPaymentType] = useState<PaymentType>('deposit_60');
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [senderName, setSenderName] = useState(currentUser?.name || '');
  const [transferRef, setTransferRef] = useState('');
  const [receiptData, setReceiptData] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);

  // Simulated card fields (never persisted or sent raw)
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState(currentUser?.name || '');

  // Schedule payment state
  const [scheduleDate, setScheduleDate] = useState(getTodayISO());

  // Refund request state
  const refundableAppointments = myAppointments.filter((a) => {
    const hasPayment = myPayments.some(
      (p) => p.appointmentId === a.id && p.status !== 'rejected',
    );
    return hasPayment && a.paymentStatus !== 'refunded' && a.paymentStatus !== 'refund_requested';
  });
  const [refundAptId, setRefundAptId] = useState(refundableAppointments[0]?.id || '');
  const refundApt =
    refundableAppointments.find((a) => a.id === refundAptId) ?? refundableAppointments[0];
  const [refundReason, setRefundReason] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState(currentUser?.name || '');

  const computedAmount = useMemo(() => {
    if (!selectedApt) return 0;
    const remaining = Math.max(0, selectedApt.totalAmount - selectedApt.amountPaidConfirmed);
    if (paymentType === 'full_100') return remaining;
    if (paymentType === 'balance_40') return Math.min(selectedApt.balanceAmount, remaining);
    return Math.min(selectedApt.depositAmount, remaining);
  }, [selectedApt, paymentType]);

  const grossPaidForRefund = useMemo(() => {
    if (!refundApt) return 0;
    const confirmed = myPayments
      .filter((p) => p.appointmentId === refundApt.id && p.status === 'confirmed')
      .reduce((sum, p) => sum + p.amount, 0);
    if (confirmed > 0) return confirmed;
    return myPayments
      .filter((p) => p.appointmentId === refundApt.id && p.status !== 'rejected')
      .reduce((sum, p) => sum + p.amount, 0);
  }, [refundApt, myPayments]);

  const refundBreakdown = computeRefundBreakdown(grossPaidForRefund);

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const compressed = await compressImageFile(file, 800, 0.72);
      setReceiptData(compressed);
      pushToast('Receipt screenshot attached.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to read receipt image.', 'error');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApt || computedAmount <= 0) return;

    if (method === 'bank_transfer') {
      if (!transferRef.trim()) {
        pushToast('Please enter your transfer reference or sender alert ID.', 'error');
        return;
      }
      const created = await submitPayment({
        appointmentId: selectedApt.id,
        type: paymentType,
        method: 'bank_transfer',
        reference: transferRef.trim(),
        transferSenderName: senderName,
        receiptImage: receiptData || undefined,
      });
      if (created) {
        setTransferRef('');
        setReceiptData('');
      }
    } else {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12) {
        pushToast('Please enter a valid demo card number (12–16 digits).', 'error');
        return;
      }
      const brand = digits.startsWith('4') ? 'Visa' : digits.startsWith('5') ? 'Mastercard' : 'Verve';
      const last4 = digits.slice(-4);
      const mockRef = `SIM-${Date.now().toString(36).toUpperCase()}`;
      // Never store or transmit raw card number or CVV!
      const created = await submitPayment({
        appointmentId: selectedApt.id,
        type: paymentType,
        method: 'card_simulated',
        reference: mockRef,
        cardBrand: brand,
        cardLast4: last4,
      });
      if (created) {
        setCardNumber('');
        setCardExpiry('');
        setCardCvv('');
      }
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApt) return;
    await updateBalanceDueDate(selectedApt.id, scheduleDate);
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundApt) return;
    if (!refundReason.trim() || !bankName.trim() || !accountNumber.trim() || !accountName.trim()) {
      pushToast('Please complete all refund payout fields.', 'error');
      return;
    }
    const created = await requestRefund({
      appointmentId: refundApt.id,
      reason: refundReason,
      bankName,
      accountNumber,
      accountName,
    });
    if (created) {
      setRefundReason('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="pb-6 border-b border-[#E8E0DC] dark:border-[#322723]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231714] dark:text-[#F5EFEA] tracking-tight">
          Payments, Schedule &amp; Refunds
        </h1>
        <p className="mt-1.5 text-[15px] text-[#665550] dark:text-[#B8A9A1]">
          Pay your 60% upfront deposit via bank transfer or simulated card checkout, schedule your
          remaining 40% balance, or request a refund (5% processing fee applies).
        </p>
      </div>

      {/* Tab switcher */}
      <div className="grid sm:grid-cols-3 gap-2 p-1.5 bg-[#FAF7F5] dark:bg-[#1C1614] border border-[#E8E0DC] dark:border-[#322723] rounded-2xl max-w-2xl">
        {[
          { id: 'make' as PayTab, label: 'Make Payment (60%)', icon: CreditCard },
          { id: 'schedule' as PayTab, label: 'Schedule Balance', icon: Building2 },
          { id: 'refund' as PayTab, label: 'Request Refund (5% Fee)', icon: RotateCcw },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-2 py-2.5 min-h-[42px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-[#2E2420] text-[#231714] dark:text-[#F5EFEA] shadow-sm'
                : 'text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-[#F5EFEA]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {/* Make Payment */}
      {tab === 'make' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            {payableAppointments.length === 0 ? (
              <div className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-10 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-[#231714] dark:text-[#F5EFEA]">
                  No pending balances right now
                </p>
                <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
                  Book an appointment to pay your 60% upfront deposit.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('book')}
                  className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold transition-colors"
                >
                  Book Appointment
                </button>
              </div>
            ) : (
              <form
                onSubmit={handlePaymentSubmit}
                className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] p-6 space-y-6"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                    Select Appointment
                  </label>
                  <select
                    value={selectedApt?.id || ''}
                    onChange={(e) => setSelectedAptId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
                  >
                    {payableAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.serviceName} ({formatDateShort(a.date)}) — Total {formatNaira(a.totalAmount)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-2">
                    Payment Amount Type
                  </label>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'deposit_60' as PaymentType,
                        label: '60% Upfront',
                        amt: selectedApt?.depositAmount ?? 0,
                      },
                      {
                        id: 'balance_40' as PaymentType,
                        label: '40% Balance',
                        amt: selectedApt?.balanceAmount ?? 0,
                      },
                      {
                        id: 'full_100' as PaymentType,
                        label: 'Full Remaining',
                        amt: selectedApt
                          ? Math.max(0, selectedApt.totalAmount - selectedApt.amountPaidConfirmed)
                          : 0,
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentType(opt.id)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          paymentType === opt.id
                            ? 'border-[#E04843] bg-[#FDF0EF] dark:bg-[#E04843]/15'
                            : 'border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#140F0D] hover:border-[#C9BDB8] dark:hover:border-[#514039]'
                        }`}
                      >
                        <p className="text-xs font-medium text-[#665550] dark:text-[#B8A9A1]">
                          {opt.label}
                        </p>
                        <p className="font-display text-base font-bold text-[#231714] dark:text-[#F5EFEA] tabular-nums mt-0.5">
                          {formatNaira(opt.amt)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-2">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setMethod('bank_transfer')}
                      className={`py-2.5 min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        method === 'bank_transfer'
                          ? 'border-[#231714] dark:border-[#E04843] bg-[#231714] dark:bg-[#E04843] text-white'
                          : 'border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-[#231714] dark:text-[#F5EFEA]'
                      }`}
                    >
                      Bank Transfer &amp; Receipt
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod('card_simulated')}
                      className={`py-2.5 min-h-[42px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        method === 'card_simulated'
                          ? 'border-[#231714] dark:border-[#E04843] bg-[#231714] dark:bg-[#E04843] text-white'
                          : 'border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-[#231714] dark:text-[#F5EFEA]'
                      }`}
                    >
                      Card Checkout (Demo)
                    </button>
                  </div>
                </div>

                {method === 'bank_transfer' ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#E8E0DC] dark:border-[#322723] bg-[#FAF7F5] dark:bg-[#1A1412] p-4 space-y-1.5 text-sm">
                      <p className="text-xs font-semibold text-[#C53631] dark:text-[#F89C98]">
                        Transfer exact amount ({formatNaira(computedAmount)}) to:
                      </p>
                      <p className="font-semibold text-[#231714] dark:text-[#F5EFEA]">
                        {STUDIO_BANK.bankName}
                      </p>
                      <p className="font-display text-lg font-bold tracking-wider text-[#231714] dark:text-[#F5EFEA] tabular-nums">
                        {STUDIO_BANK.accountNumber}
                      </p>
                      <p className="text-xs text-[#665550] dark:text-[#B8A9A1]">
                        {STUDIO_BANK.accountName}
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                          Sender Account Name
                        </label>
                        <input
                          type="text"
                          required
                          value={senderName}
                          onChange={(e) => setSenderName(e.target.value)}
                          placeholder="Name on sending bank account"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                          Transfer Reference / Session ID
                        </label>
                        <input
                          type="text"
                          required
                          value={transferRef}
                          onChange={(e) => setTransferRef(e.target.value)}
                          placeholder="e.g. GTB-20261218-889"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                        Upload Transfer Receipt Screenshot (optional)
                      </label>
                      <label className="flex items-center justify-center gap-2 border border-dashed border-[#C9BDB8] dark:border-[#514039] rounded-xl px-4 py-4 cursor-pointer hover:bg-[#FAF7F5] dark:hover:bg-[#261D1A] text-xs font-medium text-[#665550] dark:text-[#B8A9A1] transition-colors">
                        <Upload className="w-4 h-4 text-[#E04843]" aria-hidden="true" />
                        <span>
                          {uploadingReceipt
                            ? 'Processing image...'
                            : receiptData
                              ? 'Receipt attached — click to replace'
                              : 'Choose JPG, PNG, or WebP screenshot'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleReceiptUpload}
                          className="sr-only"
                        />
                      </label>
                      {receiptData && isValidImageUrl(receiptData) && (
                        <img
                          src={receiptData}
                          alt="Uploaded transfer receipt preview"
                          className="mt-3 max-h-40 rounded-xl border border-[#E8E0DC] dark:border-[#322723] object-contain"
                        />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-xs text-[#665550] dark:text-[#B8A9A1] bg-[#FAF7F5] dark:bg-[#1A1412] border border-[#E8E0DC] dark:border-[#322723] rounded-xl p-3">
                      Simulated checkout for launch preview. Only the masked last 4 digits and
                      transaction reference are recorded — full card numbers and CVVs are never
                      stored.
                    </p>
                    <div>
                      <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                        Name on Card
                      </label>
                      <input
                        type="text"
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                        Card Number
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) =>
                          setCardNumber(e.target.value.replace(/[^0-9\s]/g, ''))
                        }
                        placeholder="5061 0000 0000 1234"
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] tabular-nums tracking-wider placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="08/28"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] tabular-nums placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                          CVV
                        </label>
                        <input
                          type="password"
                          required
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                          placeholder="123"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] tabular-nums placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full h-11 bg-[#E04843] hover:bg-[#C53631] text-white text-sm font-semibold rounded-xl transition-colors tabular-nums"
                >
                  Submit Payment · {formatNaira(computedAmount)}
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA]">
              Payment Summary
            </h2>
            <div className="space-y-2.5 text-sm text-[#665550] dark:text-[#B8A9A1]">
              <p>
                Every payment submission routes directly to the Jane&apos;s World Admin console for
                verification and confirmation.
              </p>
              <p>
                Once your{' '}
                <strong className="text-[#231714] dark:text-[#F5EFEA]">60% upfront deposit</strong>{' '}
                is confirmed, your appointment chair is locked immediately.
              </p>
              <p>
                If you later cancel and ask for a refund, a mandatory{' '}
                <strong className="text-[#231714] dark:text-[#F5EFEA]">
                  5% refund processing fee
                </strong>{' '}
                is deducted from the gross confirmed amount.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Schedule Balance */}
      {tab === 'schedule' && (
        <div className="max-w-xl border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#231714] dark:text-[#F5EFEA]">
            Schedule Remaining 40% Balance
          </h2>
          {payableAppointments.length === 0 ? (
            <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
              No open balances to schedule.
            </p>
          ) : (
            <form onSubmit={handleScheduleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                  Appointment
                </label>
                <select
                  value={selectedApt?.id || ''}
                  onChange={(e) => setSelectedAptId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
                >
                  {payableAppointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.serviceName} — Remaining {formatNaira(a.totalAmount - a.amountPaidConfirmed)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                  Target Payment Date
                </label>
                <input
                  type="date"
                  required
                  min={getTodayISO()}
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] tabular-nums"
                />
              </div>
              {selectedApt && (
                <p className="text-xs text-[#665550] dark:text-[#B8A9A1] tabular-nums">
                  Current scheduled date:{' '}
                  <strong className="text-[#231714] dark:text-[#F5EFEA]">
                    {selectedApt.balanceDueDate
                      ? formatDateShort(selectedApt.balanceDueDate)
                      : 'Not set'}
                  </strong>
                </p>
              )}
              <button
                type="submit"
                className="w-full h-11 bg-[#231714] dark:bg-[#E04843] hover:bg-[#3A2A25] dark:hover:bg-[#C53631] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Save Scheduled Payment Date
              </button>
            </form>
          )}
        </div>
      )}

      {/* Request Refund (5% Fee) */}
      {tab === 'refund' && (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            {refundableAppointments.length === 0 ? (
              <div className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-10 text-center space-y-2">
                <p className="font-display text-lg font-semibold text-[#231714] dark:text-[#F5EFEA]">
                  No eligible payments for refund
                </p>
                <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
                  Once you submit a deposit or full payment on an appointment, you can request a
                  refund here with the 5% fee shown upfront.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleRefundSubmit}
                className="border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614] p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                    Select Paid Appointment
                  </label>
                  <select
                    value={refundApt?.id || ''}
                    onChange={(e) => setRefundAptId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
                  >
                    {refundableAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.serviceName} ({formatDateShort(a.date)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1.5">
                    Reason for Refund
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Briefly let us know why you are requesting a refund..."
                    className="w-full p-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. Access Bank, GTBank"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                      placeholder="10-digit NUBAN"
                      className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA] tabular-nums placeholder:text-[#9A8A85] dark:placeholder:text-[#7D6E67]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#231714] dark:text-[#F5EFEA] mb-1">
                    Account Name
                  </label>
                  <input
                    type="text"
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#140F0D] text-sm text-[#231714] dark:text-[#F5EFEA]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-11 bg-[#231714] dark:bg-[#E04843] hover:bg-[#3A2A25] dark:hover:bg-[#C53631] text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  Submit Refund Request
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-[#FAF7F5] dark:bg-[#1A1412] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#231714] dark:text-[#F5EFEA]">
              5% Refund Fee Breakdown
            </h2>
            <div className="space-y-3 text-sm border-t border-b border-[#E8E0DC] dark:border-[#322723] py-4 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#665550] dark:text-[#B8A9A1]">Gross Amount Paid</span>
                <span className="font-semibold text-[#231714] dark:text-[#F5EFEA]">
                  {formatNaira(refundBreakdown.grossPaid)}
                </span>
              </div>
              <div className="flex justify-between text-[#C53631] dark:text-[#F89C98]">
                <span>Mandatory Refund Fee (5%)</span>
                <span className="font-semibold">
                  − {formatNaira(refundBreakdown.refundFeeAmount)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#E8E0DC] dark:border-[#322723]">
                <span className="font-bold text-[#231714] dark:text-[#F5EFEA]">
                  Net Refundable (95%)
                </span>
                <span className="font-display text-lg font-bold text-[#15803D] dark:text-[#4ADE80]">
                  {formatNaira(refundBreakdown.netRefundAmount)}
                </span>
              </div>
            </div>
            <p className="text-xs text-[#665550] dark:text-[#B8A9A1] leading-relaxed">
              The 5% processing fee covers bank gateway and reservation handling costs. Payouts are
              disbursed after Admin confirms your request.
            </p>
          </aside>
        </div>
      )}

      {/* Payment & Refund History */}
      <section className="space-y-5 pt-6 border-t border-[#E8E0DC] dark:border-[#322723]">
        <h2 className="font-display text-2xl font-bold text-[#231714] dark:text-[#F5EFEA]">
          Transaction History
        </h2>

        {myPayments.length === 0 && myRefunds.length === 0 ? (
          <p className="text-sm text-[#665550] dark:text-[#B8A9A1]">
            No payments or refund requests recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-[#E8E0DC] dark:border-[#322723] rounded-2xl bg-white dark:bg-[#1C1614]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF7F5] dark:bg-[#1A1412] text-xs font-semibold text-[#665550] dark:text-[#B8A9A1] border-b border-[#E8E0DC] dark:border-[#322723]">
                <tr>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Method / Reference</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE7] dark:divide-[#2E2420]">
                {myPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF7F5]/60 dark:hover:bg-[#261D1A]/60">
                    <td className="py-3 px-4 font-medium text-[#231714] dark:text-[#F5EFEA]">
                      {p.type === 'deposit_60'
                        ? '60% Deposit'
                        : p.type === 'balance_40'
                          ? '40% Balance'
                          : 'Full Payment'}
                    </td>
                    <td className="py-3 px-4 text-[#665550] dark:text-[#B8A9A1]">
                      {p.serviceName}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#665550] dark:text-[#B8A9A1] tabular-nums">
                      {p.method === 'bank_transfer'
                        ? `Transfer · ${p.reference}`
                        : `${p.cardBrand || 'Card'} •••• ${p.cardLast4} · ${p.reference}`}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#231714] dark:text-[#F5EFEA]">
                      {formatNaira(p.amount)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold capitalize">
                      <span
                        className={
                          p.status === 'confirmed'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : p.status === 'rejected'
                              ? 'text-[#C53631] dark:text-[#F89C98]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                        }
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {myRefunds.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAF7F5]/60 dark:hover:bg-[#261D1A]/60">
                    <td className="py-3 px-4 font-medium text-[#C53631] dark:text-[#F89C98]">
                      Refund (5% fee)
                    </td>
                    <td className="py-3 px-4 text-[#665550] dark:text-[#B8A9A1]">
                      {r.serviceName}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#665550] dark:text-[#B8A9A1] tabular-nums">
                      Fee {formatNaira(r.refundFeeAmount)} → {r.bankName}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                      {formatNaira(r.netRefundAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold capitalize">
                      <span
                        className={
                          r.status === 'confirmed'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : r.status === 'rejected'
                              ? 'text-[#C53631] dark:text-[#F89C98]'
                              : 'text-[#B45309] dark:text-[#FCD34D]'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
