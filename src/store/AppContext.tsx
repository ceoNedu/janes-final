import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SEED_CATALOG,
  SEED_INQUIRIES,
  SEED_REVIEWS,
  SEED_SERVICES,
  SEED_STYLISTS,
  SEED_USERS,
} from '../data/seedData';
import {
  Appointment,
  AuthMethod,
  BookingPrefill,
  CatalogProduct,
  Inquiry,
  PageId,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  ReferralRecord,
  RefundRequest,
  ServiceItem,
  ServiceReview,
  Stylist,
  ToastMessage,
  UserAccount,
} from '../types';
import {
  computeBalance40,
  computeDeposit60,
  computeRefundBreakdown,
  generateId,
  generateReferralCode,
  simpleHash,
} from '../utils/format';

const STORAGE_KEY = 'janes_world_studio_v1';
const SESSION_KEY = 'janes_world_session_uid';

interface PersistedState {
  users: UserAccount[];
  services: ServiceItem[];
  catalog: CatalogProduct[];
  stylists: Stylist[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  refunds: RefundRequest[];
  reviews: ServiceReview[];
  referrals: ReferralRecord[];
  inquiries: Inquiry[];
}

function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.services)) {
        return {
          users: parsed.users.length > 0 ? parsed.users : SEED_USERS,
          services: parsed.services.length > 0 ? parsed.services : SEED_SERVICES,
          catalog: Array.isArray(parsed.catalog) && parsed.catalog.length > 0 ? parsed.catalog : SEED_CATALOG,
          stylists: Array.isArray(parsed.stylists) && parsed.stylists.length > 0 ? parsed.stylists : SEED_STYLISTS,
          appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          refunds: Array.isArray(parsed.refunds) ? parsed.refunds : [],
          reviews: Array.isArray(parsed.reviews) ? parsed.reviews : SEED_REVIEWS,
          referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
          inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : SEED_INQUIRIES,
        };
      }
    }
  } catch {
    // Corrupted localStorage falls back cleanly to initial seed.
  }
  return {
    users: SEED_USERS,
    services: SEED_SERVICES,
    catalog: SEED_CATALOG,
    stylists: SEED_STYLISTS,
    appointments: [],
    payments: [],
    refunds: [],
    reviews: SEED_REVIEWS,
    referrals: [],
    inquiries: SEED_INQUIRIES,
  };
}

interface RegisterUserInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  authMethod: AuthMethod;
  referralCodeUsed?: string;
}

interface CreateAppointmentInput {
  serviceId: string;
  selectedTierLabel?: string;
  servicePrice: number;
  catalogAddOnId?: string;
  stylistId: string;
  date: string;
  time: string;
  balanceDueDate?: string;
  notes?: string;
}

interface SubmitPaymentInput {
  appointmentId: string;
  type: PaymentType;
  method: PaymentMethod;
  amount: number;
  reference: string;
  transferSenderName?: string;
  receiptImage?: string;
  cardBrand?: string;
  cardLast4?: string;
}

interface SubmitRefundInput {
  appointmentId: string;
  reason: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

interface AppContextValue {
  // Navigation
  activePage: PageId;
  navigate: (page: PageId, prefill?: BookingPrefill) => void;
  bookingPrefill: BookingPrefill;
  clearBookingPrefill: () => void;
  capturedRefCode: string;

  // Auth
  currentUser: UserAccount | null;
  isAdmin: boolean;
  loginUser: (identifier: string, password: string, method: AuthMethod) => { ok: boolean; error?: string };
  loginWithPhoneOtp: (phone: string, name?: string, referralCodeUsed?: string) => { ok: boolean; error?: string };
  loginWithGoogle: (email: string, name: string, referralCodeUsed?: string) => { ok: boolean; error?: string };
  registerUser: (input: RegisterUserInput) => { ok: boolean; error?: string };
  loginAdmin: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;

  // Data collections
  users: UserAccount[];
  services: ServiceItem[];
  catalog: CatalogProduct[];
  stylists: Stylist[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  refunds: RefundRequest[];
  reviews: ServiceReview[];
  referrals: ReferralRecord[];
  inquiries: Inquiry[];

  // User actions
  createAppointment: (input: CreateAppointmentInput) => Appointment | null;
  requestReschedule: (appointmentId: string, newDate: string, newTime: string) => boolean;
  cancelAppointment: (appointmentId: string) => boolean;
  updateBalanceDueDate: (appointmentId: string, dueDate: string) => boolean;
  submitPayment: (input: SubmitPaymentInput) => PaymentRecord | null;
  requestRefund: (input: SubmitRefundInput) => RefundRequest | null;
  submitReview: (input: {
    serviceId: string;
    stylistId?: string;
    appointmentId?: string;
    rating: number;
    comment: string;
  }) => ServiceReview | null;
  submitInquiry: (input: { name: string; contact: string; subject: string; message: string }) => Inquiry;

  // Admin actions
  adminConfirmPayment: (paymentId: string, decision: 'confirmed' | 'rejected', note?: string) => void;
  adminConfirmAppointment: (appointmentId: string, decision: 'confirmed' | 'completed' | 'cancelled') => void;
  adminConfirmReschedule: (appointmentId: string, approve: boolean) => void;
  adminConfirmRefund: (refundId: string, decision: 'confirmed' | 'rejected', note?: string) => void;
  adminSaveService: (service: Omit<ServiceItem, 'id' | 'rating' | 'reviewCount'> & { id?: string }) => void;
  adminDeleteService: (serviceId: string) => void;
  adminSaveCatalogProduct: (product: Omit<CatalogProduct, 'id'> & { id?: string }) => void;
  adminDeleteCatalogProduct: (productId: string) => void;
  adminSaveStylist: (stylist: Omit<Stylist, 'id' | 'rating' | 'reviewCount' | 'completedJobs'> & { id?: string }) => void;
  adminResolveInquiry: (inquiryId: string, reply: string) => void;
  adminDeleteReview: (reviewId: string) => void;

  // Helpers
  getRecommendedStylist: (serviceCategory: ServiceItem['category']) => Stylist | undefined;
  toasts: ToastMessage[];
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(getInitialState);
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [activePage, setActivePage] = useState<PageId>('home');
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [capturedRefCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('ref') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });

  // Persist state safely to localStorage.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota reached; keep state in memory for current session.
    }
  }, [state]);

  useEffect(() => {
    try {
      if (sessionUserId) {
        localStorage.setItem(SESSION_KEY, sessionUserId);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage write errors.
    }
  }, [sessionUserId]);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === sessionUserId) ?? null,
    [state.users, sessionUserId],
  );

  const isAdmin = currentUser?.role === 'admin';

  const navigate = useCallback(
    (page: PageId, prefill?: BookingPrefill) => {
      if (page === 'admin' && !isAdmin) {
        pushToast('Admin console is restricted to authorized administrators.', 'error');
        return;
      }
      if (prefill) {
        setBookingPrefill(prefill);
      }
      setActivePage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isAdmin, pushToast],
  );

  const clearBookingPrefill = useCallback(() => setBookingPrefill({}), []);

  const linkReferralIfValid = useCallback(
    (prev: PersistedState, newUser: UserAccount, refCode?: string): ReferralRecord[] => {
      const normalized = (refCode || '').trim().toUpperCase();
      if (!normalized) return prev.referrals;
      const referrer = prev.users.find(
        (u) => u.referralCode.toUpperCase() === normalized && u.id !== newUser.id,
      );
      if (!referrer) return prev.referrals;
      const alreadyExists = prev.referrals.some((r) => r.referredUserId === newUser.id);
      if (alreadyExists) return prev.referrals;
      return [
        {
          id: generateId('ref'),
          referrerUserId: referrer.id,
          referrerCode: referrer.referralCode,
          referredUserId: newUser.id,
          referredName: newUser.name,
          status: 'registered',
          createdAt: new Date().toISOString(),
        },
        ...prev.referrals,
      ];
    },
    [],
  );

  const registerUser = useCallback(
    (input: RegisterUserInput): { ok: boolean; error?: string } => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      const phone = input.phone.trim();
      if (name.length < 2) return { ok: false, error: 'Please enter your full name.' };
      if (input.authMethod === 'email' && !email.includes('@')) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (phone.length < 7 && input.authMethod === 'phone') {
        return { ok: false, error: 'Please enter a valid phone number.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      const duplicate = state.users.find(
        (u) =>
          (email && u.email.toLowerCase() === email) ||
          (phone && u.phone.replace(/\s+/g, '') === phone.replace(/\s+/g, '')),
      );
      if (duplicate) {
        return { ok: false, error: 'An account with this email or phone already exists. Please log in.' };
      }

      const refCodeUsed = (input.referralCodeUsed || capturedRefCode).trim().toUpperCase();
      const newUser: UserAccount = {
        id: generateId('usr'),
        name,
        email,
        phone,
        passwordHash: simpleHash(input.password),
        role: 'user',
        authMethod: input.authMethod,
        referralCode: generateReferralCode(name),
        referredByCode: refCodeUsed || undefined,
        joinedAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        users: [newUser, ...prev.users],
        referrals: linkReferralIfValid(prev, newUser, refCodeUsed),
      }));
      setSessionUserId(newUser.id);
      setActivePage('home');
      pushToast(`Welcome to Jane's World, ${newUser.name}!`);
      return { ok: true };
    },
    [state.users, capturedRefCode, linkReferralIfValid, pushToast],
  );

  const loginUser = useCallback(
    (identifier: string, password: string, method: AuthMethod): { ok: boolean; error?: string } => {
      const normalized = identifier.trim().toLowerCase();
      const digitsOnly = identifier.replace(/\D/g, '');
      const user = state.users.find((u) => {
        if (method === 'phone') {
          return u.phone.replace(/\D/g, '') === digitsOnly && digitsOnly.length >= 7;
        }
        return u.email.toLowerCase() === normalized;
      });
      if (!user) {
        return { ok: false, error: 'No matching account found. Please create a new account.' };
      }
      if (user.role === 'admin') {
        return { ok: false, error: 'Admin accounts must sign in using the Admin Login tab.' };
      }
      if (user.passwordHash !== simpleHash(password)) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
      setSessionUserId(user.id);
      setActivePage('home');
      pushToast(`Welcome back, ${user.name}.`);
      return { ok: true };
    },
    [state.users, pushToast],
  );

  const loginWithPhoneOtp = useCallback(
    (phone: string, name?: string, referralCodeUsed?: string): { ok: boolean; error?: string } => {
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 7) {
        return { ok: false, error: 'Please enter a valid phone number.' };
      }
      const existing = state.users.find((u) => u.phone.replace(/\D/g, '') === digits);
      if (existing) {
        if (existing.role === 'admin') {
          return { ok: false, error: 'Admin accounts must sign in via the Admin Login tab.' };
        }
        setSessionUserId(existing.id);
        setActivePage('home');
        pushToast(`Signed in via phone as ${existing.name}.`);
        return { ok: true };
      }
      const cleanName = (name || '').trim() || `Client ${digits.slice(-4)}`;
      const refCode = (referralCodeUsed || capturedRefCode).trim().toUpperCase();
      const newUser: UserAccount = {
        id: generateId('usr'),
        name: cleanName,
        email: '',
        phone: phone.trim(),
        passwordHash: simpleHash(`phone_otp_${digits}`),
        role: 'user',
        authMethod: 'phone',
        referralCode: generateReferralCode(cleanName),
        referredByCode: refCode || undefined,
        joinedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        users: [newUser, ...prev.users],
        referrals: linkReferralIfValid(prev, newUser, refCode),
      }));
      setSessionUserId(newUser.id);
      setActivePage('home');
      pushToast(`Phone verified. Welcome to Jane's World, ${newUser.name}!`);
      return { ok: true };
    },
    [state.users, capturedRefCode, linkReferralIfValid, pushToast],
  );

  const loginWithGoogle = useCallback(
    (email: string, name: string, referralCodeUsed?: string): { ok: boolean; error?: string } => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();
      if (!cleanEmail.includes('@') || !cleanName) {
        return { ok: false, error: 'Please enter your Google account name and email.' };
      }
      const existing = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        if (existing.role === 'admin') {
          return { ok: false, error: 'Use the Admin Login tab to sign into an admin account.' };
        }
        setSessionUserId(existing.id);
        setActivePage('home');
        pushToast(`Signed in with Google as ${existing.name}.`);
        return { ok: true };
      }
      const refCode = (referralCodeUsed || capturedRefCode).trim().toUpperCase();
      const newUser: UserAccount = {
        id: generateId('usr'),
        name: cleanName,
        email: cleanEmail,
        phone: '',
        passwordHash: simpleHash(`google_${cleanEmail}`),
        role: 'user',
        authMethod: 'google',
        referralCode: generateReferralCode(cleanName),
        referredByCode: refCode || undefined,
        joinedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        users: [newUser, ...prev.users],
        referrals: linkReferralIfValid(prev, newUser, refCode),
      }));
      setSessionUserId(newUser.id);
      setActivePage('home');
      pushToast(`Google account connected. Welcome, ${newUser.name}!`);
      return { ok: true };
    },
    [state.users, capturedRefCode, linkReferralIfValid, pushToast],
  );

  const loginAdmin = useCallback(
    (email: string, password: string): { ok: boolean; error?: string } => {
      const normalized = email.trim().toLowerCase();
      const admin = state.users.find(
        (u) => u.role === 'admin' && u.email.toLowerCase() === normalized,
      );
      if (!admin) {
        return { ok: false, error: 'No admin account matches that email.' };
      }
      if (admin.passwordHash !== simpleHash(password)) {
        return { ok: false, error: 'Invalid admin password.' };
      }
      setSessionUserId(admin.id);
      setActivePage('admin');
      pushToast('Signed in to Jane’s World Admin Console.');
      return { ok: true };
    },
    [state.users, pushToast],
  );

  const logout = useCallback(() => {
    setSessionUserId(null);
    setActivePage('home');
    pushToast('You have been logged out.', 'info');
  }, [pushToast]);

  const createAppointment = useCallback(
    (input: CreateAppointmentInput): Appointment | null => {
      if (!currentUser) {
        pushToast('Please log in before booking an appointment.', 'error');
        return null;
      }
      const service = state.services.find((s) => s.id === input.serviceId);
      const stylist = state.stylists.find((st) => st.id === input.stylistId);
      if (!service || !stylist) {
        pushToast('Selected service or stylist is unavailable.', 'error');
        return null;
      }
      const addOn = input.catalogAddOnId
        ? state.catalog.find((p) => p.id === input.catalogAddOnId)
        : undefined;
      const addOnPrice = addOn ? addOn.price : 0;
      const totalAmount = input.servicePrice + addOnPrice;
      const depositAmount = computeDeposit60(totalAmount);
      const balanceAmount = computeBalance40(totalAmount);
      const now = new Date().toISOString();

      const appointment: Appointment = {
        id: generateId('apt'),
        userId: currentUser.id,
        userName: currentUser.name,
        userPhone: currentUser.phone || currentUser.email,
        serviceId: service.id,
        serviceName: service.name,
        serviceCategory: service.category,
        selectedTierLabel: input.selectedTierLabel,
        servicePrice: input.servicePrice,
        catalogAddOnId: addOn?.id,
        catalogAddOnName: addOn?.name,
        catalogAddOnPrice: addOnPrice,
        stylistId: stylist.id,
        stylistName: stylist.name,
        date: input.date,
        time: input.time,
        totalAmount,
        depositAmount,
        balanceAmount,
        amountPaidConfirmed: 0,
        balanceDueDate: input.balanceDueDate || input.date,
        notes: input.notes?.trim() || undefined,
        status: 'pending',
        paymentStatus: 'unpaid',
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => ({
        ...prev,
        appointments: [appointment, ...prev.appointments],
        referrals: prev.referrals.map((r) =>
          r.referredUserId === currentUser.id ? { ...r, status: 'booked' } : r,
        ),
      }));
      pushToast('Appointment reserved! Complete your 60% upfront deposit to lock your slot.');
      return appointment;
    },
    [currentUser, state.services, state.stylists, state.catalog, pushToast],
  );

  const requestReschedule = useCallback(
    (appointmentId: string, newDate: string, newTime: string): boolean => {
      if (!currentUser) return false;
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId && (apt.userId === currentUser.id || isAdmin)
            ? {
                ...apt,
                requestedDate: newDate,
                requestedTime: newTime,
                status: 'reschedule_requested',
                updatedAt: new Date().toISOString(),
              }
            : apt,
        ),
      }));
      pushToast('Reschedule request sent for Admin confirmation.');
      return true;
    },
    [currentUser, isAdmin, pushToast],
  );

  const cancelAppointment = useCallback(
    (appointmentId: string): boolean => {
      if (!currentUser) return false;
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId && (apt.userId === currentUser.id || isAdmin)
            ? {
                ...apt,
                status: 'cancelled',
                updatedAt: new Date().toISOString(),
              }
            : apt,
        ),
      }));
      pushToast('Appointment cancelled. If you made a payment, you can request a refund (5% fee applies).', 'info');
      return true;
    },
    [currentUser, isAdmin, pushToast],
  );

  const updateBalanceDueDate = useCallback(
    (appointmentId: string, dueDate: string): boolean => {
      if (!currentUser) return false;
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId && apt.userId === currentUser.id
            ? { ...apt, balanceDueDate: dueDate, updatedAt: new Date().toISOString() }
            : apt,
        ),
      }));
      pushToast('Balance payment date scheduled.');
      return true;
    },
    [currentUser, pushToast],
  );

  const submitPayment = useCallback(
    (input: SubmitPaymentInput): PaymentRecord | null => {
      if (!currentUser) return null;
      const apt = state.appointments.find((a) => a.id === input.appointmentId);
      if (!apt) {
        pushToast('Appointment not found.', 'error');
        return null;
      }
      const payment: PaymentRecord = {
        id: generateId('pay'),
        appointmentId: apt.id,
        serviceName: apt.serviceName,
        userId: currentUser.id,
        userName: currentUser.name,
        type: input.type,
        method: input.method,
        amount: Math.round(input.amount),
        reference: input.reference.trim().toUpperCase(),
        transferSenderName: input.transferSenderName?.trim() || undefined,
        receiptImage: input.receiptImage,
        cardBrand: input.cardBrand,
        cardLast4: input.cardLast4,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        appointments: prev.appointments.map((a) =>
          a.id === apt.id
            ? {
                ...a,
                paymentStatus: a.amountPaidConfirmed > 0 ? a.paymentStatus : 'deposit_pending',
                updatedAt: new Date().toISOString(),
              }
            : a,
        ),
      }));
      pushToast('Payment submitted! Awaiting Admin confirmation.');
      return payment;
    },
    [currentUser, state.appointments, pushToast],
  );

  const requestRefund = useCallback(
    (input: SubmitRefundInput): RefundRequest | null => {
      if (!currentUser) return null;
      const apt = state.appointments.find((a) => a.id === input.appointmentId);
      if (!apt) {
        pushToast('Appointment not found.', 'error');
        return null;
      }
      const confirmedTotal = state.payments
        .filter((p) => p.appointmentId === apt.id && p.status === 'confirmed')
        .reduce((sum, p) => sum + p.amount, 0);
      const pendingOrConfirmed =
        confirmedTotal > 0
          ? confirmedTotal
          : state.payments
              .filter((p) => p.appointmentId === apt.id && p.status !== 'rejected')
              .reduce((sum, p) => sum + p.amount, 0);
      if (pendingOrConfirmed <= 0) {
        pushToast('No payment found on this appointment to refund.', 'error');
        return null;
      }
      const breakdown = computeRefundBreakdown(pendingOrConfirmed);
      const refund: RefundRequest = {
        id: generateId('rfd'),
        appointmentId: apt.id,
        serviceName: apt.serviceName,
        userId: currentUser.id,
        userName: currentUser.name,
        grossPaid: breakdown.grossPaid,
        refundFeePercent: 5,
        refundFeeAmount: breakdown.refundFeeAmount,
        netRefundAmount: breakdown.netRefundAmount,
        reason: input.reason.trim(),
        bankName: input.bankName.trim(),
        accountNumber: input.accountNumber.trim(),
        accountName: input.accountName.trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        refunds: [refund, ...prev.refunds],
        appointments: prev.appointments.map((a) =>
          a.id === apt.id
            ? { ...a, paymentStatus: 'refund_requested', updatedAt: new Date().toISOString() }
            : a,
        ),
      }));
      pushToast('Refund request submitted with 5% fee calculated. Awaiting Admin confirmation.');
      return refund;
    },
    [currentUser, state.appointments, state.payments, pushToast],
  );

  const submitReview = useCallback(
    (input: {
      serviceId: string;
      stylistId?: string;
      appointmentId?: string;
      rating: number;
      comment: string;
    }): ServiceReview | null => {
      if (!currentUser) return null;
      const service = state.services.find((s) => s.id === input.serviceId);
      if (!service) return null;
      const stylist = input.stylistId
        ? state.stylists.find((st) => st.id === input.stylistId)
        : undefined;
      const review: ServiceReview = {
        id: generateId('rev'),
        userId: currentUser.id,
        userName: currentUser.name,
        serviceId: service.id,
        serviceName: service.name,
        stylistId: stylist?.id,
        stylistName: stylist?.name,
        appointmentId: input.appointmentId,
        rating: Math.min(5, Math.max(1, input.rating)),
        comment: input.comment.trim(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        const nextReviews = [review, ...prev.reviews];
        const nextServices = prev.services.map((s) => {
          if (s.id !== service.id) return s;
          const totalScore = s.rating * s.reviewCount + review.rating;
          const nextCount = s.reviewCount + 1;
          return {
            ...s,
            rating: Number((totalScore / nextCount).toFixed(2)),
            reviewCount: nextCount,
          };
        });
        const nextStylists = prev.stylists.map((st) => {
          if (!stylist || st.id !== stylist.id) return st;
          const totalScore = st.rating * st.reviewCount + review.rating;
          const nextCount = st.reviewCount + 1;
          return {
            ...st,
            rating: Number((totalScore / nextCount).toFixed(2)),
            reviewCount: nextCount,
          };
        });
        return {
          ...prev,
          reviews: nextReviews,
          services: nextServices,
          stylists: nextStylists,
        };
      });
      pushToast('Thank you! Your service review is now live.');
      return review;
    },
    [currentUser, state.services, state.stylists, pushToast],
  );

  const submitInquiry = useCallback(
    (input: { name: string; contact: string; subject: string; message: string }): Inquiry => {
      const inquiry: Inquiry = {
        id: generateId('inq'),
        userId: currentUser?.id,
        name: input.name.trim(),
        contact: input.contact.trim(),
        subject: input.subject.trim(),
        message: input.message.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, inquiries: [inquiry, ...prev.inquiries] }));
      pushToast('Inquiry received! Our team will respond shortly.');
      return inquiry;
    },
    [currentUser, pushToast],
  );

  // Admin actions
  const adminConfirmPayment = useCallback(
    (paymentId: string, decision: 'confirmed' | 'rejected', note?: string) => {
      if (!isAdmin) return;
      setState((prev) => {
        const target = prev.payments.find((p) => p.id === paymentId);
        if (!target) return prev;
        const nextPayments = prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: decision,
                adminNote: note?.trim() || undefined,
                confirmedAt: new Date().toISOString(),
              }
            : p,
        );
        const confirmedSum = nextPayments
          .filter((p) => p.appointmentId === target.appointmentId && p.status === 'confirmed')
          .reduce((sum, p) => sum + p.amount, 0);
        const nextAppointments = prev.appointments.map((apt): Appointment => {
          if (apt.id !== target.appointmentId) return apt;
          if (decision === 'rejected') {
            return {
              ...apt,
              paymentStatus: confirmedSum > 0 ? apt.paymentStatus : 'unpaid',
              updatedAt: new Date().toISOString(),
            };
          }
          const isFull = confirmedSum >= apt.totalAmount;
          return {
            ...apt,
            amountPaidConfirmed: confirmedSum,
            paymentStatus: isFull ? 'fully_paid' : 'deposit_confirmed',
            status: apt.status === 'pending' ? 'confirmed' : apt.status,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...prev, payments: nextPayments, appointments: nextAppointments };
      });
      pushToast(decision === 'confirmed' ? 'Payment confirmed & booking updated.' : 'Payment marked rejected.');
    },
    [isAdmin, pushToast],
  );

  const adminConfirmAppointment = useCallback(
    (appointmentId: string, decision: 'confirmed' | 'completed' | 'cancelled') => {
      if (!isAdmin) return;
      setState((prev) => {
        const apt = prev.appointments.find((a) => a.id === appointmentId);
        return {
          ...prev,
          appointments: prev.appointments.map((a) =>
            a.id === appointmentId
              ? { ...a, status: decision, updatedAt: new Date().toISOString() }
              : a,
          ),
          stylists:
            decision === 'completed' && apt && apt.status !== 'completed'
              ? prev.stylists.map((st) =>
                  st.id === apt.stylistId ? { ...st, completedJobs: st.completedJobs + 1 } : st,
                )
              : prev.stylists,
        };
      });
      pushToast(`Appointment marked ${decision}.`);
    },
    [isAdmin, pushToast],
  );

  const adminConfirmReschedule = useCallback(
    (appointmentId: string, approve: boolean) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) => {
          if (apt.id !== appointmentId) return apt;
          if (approve && apt.requestedDate && apt.requestedTime) {
            return {
              ...apt,
              date: apt.requestedDate,
              time: apt.requestedTime,
              requestedDate: undefined,
              requestedTime: undefined,
              status: 'confirmed',
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...apt,
            requestedDate: undefined,
            requestedTime: undefined,
            status: 'confirmed',
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      pushToast(approve ? 'Reschedule confirmed with new slot.' : 'Reschedule request declined; original slot kept.');
    },
    [isAdmin, pushToast],
  );

  const adminConfirmRefund = useCallback(
    (refundId: string, decision: 'confirmed' | 'rejected', note?: string) => {
      if (!isAdmin) return;
      setState((prev) => {
        const target = prev.refunds.find((r) => r.id === refundId);
        if (!target) return prev;
        return {
          ...prev,
          refunds: prev.refunds.map((r) =>
            r.id === refundId
              ? {
                  ...r,
                  status: decision,
                  adminNote: note?.trim() || undefined,
                  confirmedAt: new Date().toISOString(),
                }
              : r,
          ),
          appointments: prev.appointments.map((a) =>
            a.id === target.appointmentId
              ? {
                  ...a,
                  paymentStatus: decision === 'confirmed' ? 'refunded' : 'deposit_confirmed',
                  status: decision === 'confirmed' ? 'cancelled' : a.status,
                  updatedAt: new Date().toISOString(),
                }
              : a,
          ),
        };
      });
      pushToast(decision === 'confirmed' ? 'Refund confirmed (5% fee retained).' : 'Refund request rejected.');
    },
    [isAdmin, pushToast],
  );

  const adminSaveService = useCallback(
    (service: Omit<ServiceItem, 'id' | 'rating' | 'reviewCount'> & { id?: string }) => {
      if (!isAdmin) return;
      setState((prev) => {
        if (service.id) {
          return {
            ...prev,
            services: prev.services.map((s) =>
              s.id === service.id ? { ...s, ...service, id: s.id } : s,
            ),
          };
        }
        const created: ServiceItem = {
          ...service,
          id: generateId('svc'),
          rating: 5.0,
          reviewCount: 0,
        };
        return { ...prev, services: [created, ...prev.services] };
      });
      pushToast(service.id ? 'Service & pricing updated.' : 'New service added to Jane’s World.');
    },
    [isAdmin, pushToast],
  );

  const adminDeleteService = useCallback(
    (serviceId: string) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        services: prev.services.filter((s) => s.id !== serviceId),
      }));
      pushToast('Service removed.', 'info');
    },
    [isAdmin, pushToast],
  );

  const adminSaveCatalogProduct = useCallback(
    (product: Omit<CatalogProduct, 'id'> & { id?: string }) => {
      if (!isAdmin) return;
      setState((prev) => {
        if (product.id) {
          return {
            ...prev,
            catalog: prev.catalog.map((p) =>
              p.id === product.id ? { ...p, ...product, id: p.id } : p,
            ),
          };
        }
        const created: CatalogProduct = {
          ...product,
          id: generateId('cat'),
        };
        return { ...prev, catalog: [created, ...prev.catalog] };
      });
      pushToast(product.id ? 'Catalog product updated.' : 'New hair/product added to catalog.');
    },
    [isAdmin, pushToast],
  );

  const adminDeleteCatalogProduct = useCallback(
    (productId: string) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        catalog: prev.catalog.filter((p) => p.id !== productId),
      }));
      pushToast('Catalog item removed.', 'info');
    },
    [isAdmin, pushToast],
  );

  const adminSaveStylist = useCallback(
    (stylist: Omit<Stylist, 'id' | 'rating' | 'reviewCount' | 'completedJobs'> & { id?: string }) => {
      if (!isAdmin) return;
      setState((prev) => {
        if (stylist.id) {
          return {
            ...prev,
            stylists: prev.stylists.map((st) =>
              st.id === stylist.id ? { ...st, ...stylist, id: st.id } : st,
            ),
          };
        }
        const created: Stylist = {
          ...stylist,
          id: generateId('sty'),
          rating: 5.0,
          reviewCount: 0,
          completedJobs: 0,
        };
        return { ...prev, stylists: [...prev.stylists, created] };
      });
      pushToast(stylist.id ? 'Stylist profile updated.' : 'New stylist added to the team!');
    },
    [isAdmin, pushToast],
  );

  const adminResolveInquiry = useCallback(
    (inquiryId: string, reply: string) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        inquiries: prev.inquiries.map((inq) =>
          inq.id === inquiryId ? { ...inq, status: 'resolved', adminReply: reply.trim() } : inq,
        ),
      }));
      pushToast('Inquiry marked resolved.');
    },
    [isAdmin, pushToast],
  );

  const adminDeleteReview = useCallback(
    (reviewId: string) => {
      if (!isAdmin) return;
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== reviewId),
      }));
      pushToast('Review removed.', 'info');
    },
    [isAdmin, pushToast],
  );

  const getRecommendedStylist = useCallback(
    (serviceCategory: ServiceItem['category']): Stylist | undefined => {
      const matching = state.stylists
        .filter((st) => st.active && st.specialties.includes(serviceCategory))
        .sort((a, b) => {
          if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
          return b.rating - a.rating;
        });
      return matching[0] ?? state.stylists.find((st) => st.active);
    },
    [state.stylists],
  );

  const value: AppContextValue = {
    activePage,
    navigate,
    bookingPrefill,
    clearBookingPrefill,
    capturedRefCode,
    currentUser,
    isAdmin,
    loginUser,
    loginWithPhoneOtp,
    loginWithGoogle,
    registerUser,
    loginAdmin,
    logout,
    users: state.users,
    services: state.services,
    catalog: state.catalog,
    stylists: state.stylists,
    appointments: state.appointments,
    payments: state.payments,
    refunds: state.refunds,
    reviews: state.reviews,
    referrals: state.referrals,
    inquiries: state.inquiries,
    createAppointment,
    requestReschedule,
    cancelAppointment,
    updateBalanceDueDate,
    submitPayment,
    requestRefund,
    submitReview,
    submitInquiry,
    adminConfirmPayment,
    adminConfirmAppointment,
    adminConfirmReschedule,
    adminConfirmRefund,
    adminSaveService,
    adminDeleteService,
    adminSaveCatalogProduct,
    adminDeleteCatalogProduct,
    adminSaveStylist,
    adminResolveInquiry,
    adminDeleteReview,
    getRecommendedStylist,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider.');
  return ctx;
}
