import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  ActivityLog,
  Appointment,
  AuthMethod,
  BookingPrefill,
  CatalogProduct,
  EmailVerificationNotice,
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
  TransactionReceipt,
  UserAccount,
  UserDirectoryRecord,
} from '../types';
import { generateId } from '../utils/format';

export type PublicUser = Omit<
  UserAccount,
  | 'passwordHash'
  | 'emailVerificationTokenHash'
  | 'emailVerificationExpiresAt'
  | 'emailVerificationCodeHash'
  | 'emailVerificationCodeExpiresAt'
  | 'emailVerificationCodeAttempts'
>;

interface StudioSnapshot {
  users: PublicUser[];
  services: ServiceItem[];
  catalog: CatalogProduct[];
  stylists: Stylist[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  receipts: TransactionReceipt[];
  refunds: RefundRequest[];
  reviews: ServiceReview[];
  referrals: ReferralRecord[];
  inquiries: Inquiry[];
  activityLogs: ActivityLog[];
}

const EMPTY_SNAPSHOT: StudioSnapshot = {
  users: [],
  services: [],
  catalog: [],
  stylists: [],
  appointments: [],
  payments: [],
  receipts: [],
  refunds: [],
  reviews: [],
  referrals: [],
  inquiries: [],
  activityLogs: [],
};

interface AdminStatus {
  loading: boolean;
  configured: boolean;
  envOverride: boolean;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  requiresVerification?: boolean;
  pendingEmail?: string;
  pendingName?: string;
}

interface PendingEmailVerification {
  email: string;
  name: string;
  notice?: EmailVerificationNotice;
}

interface OtpSendResult {
  ok: boolean;
  error?: string;
  previewOtp?: string;
  expiresInSeconds?: number;
}

interface RegisterUserInput {
  name: string;
  username?: string;
  email: string;
  password: string;
  authMethod: AuthMethod;
  referralCodeUsed?: string;
}

interface CreateAppointmentInput {
  serviceId: string;
  tierIndex?: number;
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

interface AuthResponseBody {
  token: string;
  expiresAt: number;
  user: PublicUser;
  snapshot: StudioSnapshot;
  emailVerification?: EmailVerificationNotice;
}

interface RegisterResponseBody {
  requiresVerification?: boolean;
  pendingEmail?: string;
  pendingName?: string;
  emailVerification?: EmailVerificationNotice;
  token?: string;
  expiresAt?: number;
  user?: PublicUser;
  snapshot?: StudioSnapshot;
}

interface AppContextValue {
  // Navigation
  activePage: PageId;
  navigate: (page: PageId, prefill?: BookingPrefill) => void;
  bookingPrefill: BookingPrefill;
  clearBookingPrefill: () => void;
  capturedRefCode: string;

  // Auth (Bearer session held strictly in memory — never in localStorage)
  currentUser: PublicUser | null;
  isAdmin: boolean;
  adminStatus: AdminStatus;
  refreshAdminStatus: () => Promise<void>;
  setupAdmin: (email: string, password: string, name?: string) => Promise<AuthResult>;
  loginUser: (identifier: string, password: string, method: AuthMethod) => Promise<AuthResult>;
  sendPhoneOtp: (phone: string, name?: string, referralCodeUsed?: string, username?: string) => Promise<OtpSendResult>;
  verifyPhoneOtp: (phone: string, code: string) => Promise<AuthResult>;
  loginWithGoogle: (email: string, name: string, referralCodeUsed?: string) => Promise<AuthResult>;
  registerUser: (input: RegisterUserInput) => Promise<AuthResult>;
  loginAdmin: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  verificationNotice: EmailVerificationNotice | null;
  pendingVerification: PendingEmailVerification | null;
  clearPendingVerification: () => void;
  dismissVerificationNotice: () => void;
  verifyEmailToken: (rawToken: string) => Promise<AuthResult>;
  verifyEmailCode: (email: string, code: string) => Promise<AuthResult>;
  resendVerificationEmail: (emailOverride?: string) => Promise<AuthResult>;
  updateProfile: (input: { name: string; username: string; phone: string }) => Promise<AuthResult>;

  // Data collections (RLS-scoped by server)
  users: PublicUser[];
  services: ServiceItem[];
  catalog: CatalogProduct[];
  stylists: Stylist[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  receipts: TransactionReceipt[];
  refunds: RefundRequest[];
  reviews: ServiceReview[];
  referrals: ReferralRecord[];
  inquiries: Inquiry[];
  activityLogs: ActivityLog[];
  userDirectory: UserDirectoryRecord[];
  refreshDatabaseAudit: () => Promise<void>;
  exportDatabaseBackup: () => Promise<boolean>;

  // User actions
  createAppointment: (input: CreateAppointmentInput) => Promise<Appointment | null>;
  requestReschedule: (appointmentId: string, newDate: string, newTime: string) => Promise<boolean>;
  cancelAppointment: (appointmentId: string) => Promise<boolean>;
  updateBalanceDueDate: (appointmentId: string, dueDate: string) => Promise<boolean>;
  submitPayment: (input: SubmitPaymentInput) => Promise<PaymentRecord | null>;
  requestRefund: (input: SubmitRefundInput) => Promise<RefundRequest | null>;
  submitReview: (input: {
    serviceId: string;
    stylistId?: string;
    appointmentId?: string;
    rating: number;
    comment: string;
  }) => Promise<ServiceReview | null>;
  submitInquiry: (input: { name: string; contact: string; subject: string; message: string }) => Promise<Inquiry | null>;

  // Admin actions
  adminConfirmPayment: (paymentId: string, decision: 'confirmed' | 'rejected', note?: string) => Promise<boolean>;
  adminConfirmAppointment: (appointmentId: string, decision: 'confirmed' | 'completed' | 'cancelled') => Promise<boolean>;
  adminConfirmReschedule: (appointmentId: string, approve: boolean) => Promise<boolean>;
  adminConfirmRefund: (refundId: string, decision: 'confirmed' | 'rejected', note?: string) => Promise<boolean>;
  adminSaveService: (service: Omit<ServiceItem, 'id' | 'rating' | 'reviewCount'> & { id?: string }) => Promise<boolean>;
  adminDeleteService: (serviceId: string) => Promise<boolean>;
  adminSaveCatalogProduct: (product: Omit<CatalogProduct, 'id'> & { id?: string }) => Promise<boolean>;
  adminDeleteCatalogProduct: (productId: string) => Promise<boolean>;
  adminSaveStylist: (stylist: Omit<Stylist, 'id' | 'rating' | 'reviewCount' | 'completedJobs'> & { id?: string }) => Promise<boolean>;
  adminResolveInquiry: (inquiryId: string, reply: string) => Promise<boolean>;
  adminDeleteReview: (reviewId: string) => Promise<boolean>;

  // Helpers
  getRecommendedStylist: (serviceCategory: ServiceItem['category']) => Stylist | undefined;
  toasts: ToastMessage[];
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StudioSnapshot>(EMPTY_SNAPSHOT);
  // Strictly in-memory session token and current user (prevents token exfiltration from localStorage).
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    loading: true,
    configured: true,
    envOverride: false,
  });
  const [activePage, setActivePage] = useState<PageId>('home');
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [verificationNotice, setVerificationNotice] = useState<EmailVerificationNotice | null>(null);
  const [pendingVerification, setPendingVerification] =
    useState<PendingEmailVerification | null>(null);
  const [userDirectory, setUserDirectory] = useState<UserDirectoryRecord[]>([]);
  const [capturedRefCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
    } catch {
      return '';
    }
  });

  const isAdmin = currentUser?.role === 'admin';

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearSessionState = useCallback(() => {
    setSessionToken(null);
    setCurrentUser(null);
    setState(EMPTY_SNAPSHOT);
    setUserDirectory([]);
    setVerificationNotice(null);
    setActivePage('home');
  }, []);

  const applyAuthSession = useCallback((body: AuthResponseBody, landingPage: PageId) => {
    setSessionToken(body.token);
    setCurrentUser(body.user);
    setState({
      ...EMPTY_SNAPSHOT,
      ...body.snapshot,
      receipts: body.snapshot.receipts ?? [],
      activityLogs: body.snapshot.activityLogs ?? [],
    });
    setActivePage(landingPage);
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/admin-status', { cache: 'no-store' });
      const data = await parseJsonSafe<{
        configured?: boolean;
        envOverride?: boolean;
      }>(res);
      if (res.ok && data) {
        setAdminStatus({
          loading: false,
          configured: Boolean(data.configured),
          envOverride: Boolean(data.envOverride),
        });
        return;
      }
    } catch {
      // Keep default state on transient network failure.
    }
    setAdminStatus((prev) => ({ ...prev, loading: false }));
  }, []);

  useEffect(() => {
    void refreshAdminStatus();
  }, [refreshAdminStatus]);

  // Authenticated API helper with centralized 401/403/429 handling.
  const apiFetch = useCallback(
    async <T,>(
      path: string,
      options: RequestInit = {},
    ): Promise<
      | { ok: true; data: T }
      | {
          ok: false;
          error: string;
          status: number;
          requiresVerification?: boolean;
          pendingEmail?: string;
          pendingName?: string;
        }
    > => {
      const headers = new Headers(options.headers);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      if (sessionToken) {
        headers.set('Authorization', `Bearer ${sessionToken}`);
      }

      try {
        const res = await fetch(path, {
          ...options,
          headers,
          cache: 'no-store',
        });
        const body = await parseJsonSafe<
          T & {
            error?: string;
            requiresVerification?: boolean;
            pendingEmail?: string;
            pendingName?: string;
          }
        >(res);
        if (!res.ok) {
          const message =
            body?.error ||
            (res.status === 429
              ? 'Too many requests. Please wait briefly and try again.'
              : res.status === 403
                ? 'Access denied.'
                : res.status === 404 || res.status === 405
                  ? `Sign-in server endpoint unavailable (HTTP ${res.status}). Make sure the backend server is running.`
                  : `Request failed (HTTP ${res.status}). Please try again.`);
          if (res.status === 401 && sessionToken) {
            clearSessionState();
            pushToast('Your session expired. Please sign in again.', 'info');
          }
          return {
            ok: false,
            error: message,
            status: res.status,
            ...(body?.requiresVerification
              ? {
                  requiresVerification: true,
                  pendingEmail: body.pendingEmail,
                  pendingName: body.pendingName,
                }
              : {}),
          };
        }
        return { ok: true, data: body as T };
      } catch {
        return { ok: false, error: 'Network error. Please check your connection.', status: 0 };
      }
    },
    [sessionToken, clearSessionState, pushToast],
  );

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
      if (sessionToken) {
        void apiFetch<{ activity: ActivityLog }>('/api/activity', {
          method: 'POST',
          body: JSON.stringify({ pageId: page }),
        }).then((res) => {
          if (res.ok && res.data.activity) {
            setState((prev) => ({
              ...prev,
              activityLogs: [res.data.activity, ...prev.activityLogs].slice(0, isAdmin ? 400 : 100),
            }));
          }
        });
      }
    },
    [isAdmin, pushToast, sessionToken, apiFetch],
  );

  const clearBookingPrefill = useCallback(() => setBookingPrefill({}), []);

  // --- Auth Flows ---
  const setupAdmin = useCallback(
    async (email: string, password: string, name?: string): Promise<AuthResult> => {
      const res = await apiFetch<AuthResponseBody>('/api/auth/admin-setup', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password, name: name?.trim() }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyAuthSession(res.data, 'admin');
      await refreshAdminStatus();
      pushToast('Admin account created and secured. Welcome to Jane’s World Console.');
      return { ok: true };
    },
    [apiFetch, applyAuthSession, refreshAdminStatus, pushToast],
  );

  const dismissVerificationNotice = useCallback(() => setVerificationNotice(null), []);
  const clearPendingVerification = useCallback(() => setPendingVerification(null), []);

  const verifyEmailToken = useCallback(
    async (rawToken: string): Promise<AuthResult> => {
      const cleanToken = rawToken.trim();
      const res = await apiFetch<{
        verified: boolean;
        token?: string;
        expiresAt?: number;
        user: PublicUser;
        snapshot?: StudioSnapshot;
      }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: cleanToken }),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return { ok: false, error: res.error };
      }
      setPendingVerification(null);
      setVerificationNotice(null);
      if (res.data.token && res.data.snapshot && res.data.expiresAt) {
        applyAuthSession(
          {
            token: res.data.token,
            expiresAt: res.data.expiresAt,
            user: res.data.user,
            snapshot: res.data.snapshot,
          },
          'home',
        );
      } else {
        setCurrentUser((prev) => (prev && prev.id === res.data.user.id ? res.data.user : prev));
      }
      pushToast("Your email account has been verified! Welcome to Jane's World.");
      return { ok: true };
    },
    [apiFetch, applyAuthSession, pushToast],
  );

  const verifyEmailCode = useCallback(
    async (emailInput: string, codeInput: string): Promise<AuthResult> => {
      const cleanEmail = emailInput.trim().toLowerCase();
      const cleanCode = codeInput.replace(/\s+/g, '');
      const res = await apiFetch<{
        verified: boolean;
        token?: string;
        expiresAt?: number;
        user: PublicUser;
        snapshot?: StudioSnapshot;
      }>('/api/auth/verify-email-code', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setPendingVerification(null);
      setVerificationNotice(null);
      if (res.data.token && res.data.snapshot && res.data.expiresAt) {
        applyAuthSession(
          {
            token: res.data.token,
            expiresAt: res.data.expiresAt,
            user: res.data.user,
            snapshot: res.data.snapshot,
          },
          'home',
        );
      } else {
        setCurrentUser((prev) => (prev && prev.id === res.data.user.id ? res.data.user : prev));
      }
      pushToast("Email verified! Welcome to Jane's World.");
      return { ok: true };
    },
    [apiFetch, applyAuthSession, pushToast],
  );

  // Auto-verify if user opens a confirmation link containing ?verify_email=<token>.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('verify_email');
      if (!token) return;
      params.delete('verify_email');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      void verifyEmailToken(token);
    } catch {
      // Ignore URL parsing errors.
    }
  }, [verifyEmailToken]);

  const resendVerificationEmail = useCallback(
    async (emailOverride?: string): Promise<AuthResult> => {
      const targetEmail = (emailOverride ?? pendingVerification?.email ?? currentUser?.email ?? '').trim();
      const res = await apiFetch<{
        sent?: boolean;
        verified?: boolean;
        alreadyVerified?: boolean;
        message?: string;
        emailVerification?: EmailVerificationNotice;
      }>('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify(targetEmail ? { email: targetEmail } : {}),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return { ok: false, error: res.error };
      }
      if (res.data.alreadyVerified) {
        setCurrentUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
        setVerificationNotice(null);
        setPendingVerification(null);
        pushToast('Your email is already verified. You can sign in now.', 'info');
        return { ok: true };
      }
      if (res.data.emailVerification) {
        setVerificationNotice(res.data.emailVerification);
        setPendingVerification((prev) =>
          prev
            ? { ...prev, notice: res.data.emailVerification }
            : targetEmail
              ? { email: targetEmail, name: '', notice: res.data.emailVerification }
              : null,
        );
      }
      if (res.data.emailVerification?.mode === 'failed') {
        pushToast(
          res.data.emailVerification.error ||
            'Could not deliver the verification email right now.',
          'error',
        );
        return { ok: false, error: res.data.emailVerification.error };
      }
      pushToast(res.data.message || 'Verification email sent! Please check your inbox.');
      return { ok: true };
    },
    [apiFetch, pendingVerification?.email, currentUser?.email, pushToast],
  );

  const registerUser = useCallback(
    async (input: RegisterUserInput): Promise<AuthResult> => {
      const res = await apiFetch<RegisterResponseBody>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: input.name,
          username: input.username,
          email: input.email,
          password: input.password,
          referralCodeUsed: input.referralCodeUsed || capturedRefCode,
        }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      if (res.data.requiresVerification) {
        const pendingEmail = res.data.pendingEmail || input.email.trim().toLowerCase();
        const pendingName = res.data.pendingName || input.name.trim();
        setPendingVerification({
          email: pendingEmail,
          name: pendingName,
          notice: res.data.emailVerification,
        });
        setVerificationNotice(null);
        if (res.data.emailVerification?.mode === 'failed') {
          pushToast(
            res.data.emailVerification.error ||
              'Account created, but the verification email could not be delivered.',
            'error',
          );
        } else {
          pushToast('Account created! Enter the 6-digit code sent to your email to sign in.');
        }
        return {
          ok: true,
          requiresVerification: true,
          pendingEmail,
          pendingName,
        };
      }
      if (res.data.token && res.data.user && res.data.snapshot && res.data.expiresAt) {
        applyAuthSession(
          {
            token: res.data.token,
            expiresAt: res.data.expiresAt,
            user: res.data.user,
            snapshot: res.data.snapshot,
          },
          'home',
        );
      }
      return { ok: true };
    },
    [apiFetch, capturedRefCode, applyAuthSession, pushToast],
  );

  const updateProfile = useCallback(
    async (input: { name: string; username: string; phone: string }): Promise<AuthResult> => {
      const res = await apiFetch<{ user: PublicUser; activity: ActivityLog }>(
        '/api/account/profile',
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return { ok: false, error: res.error };
      }
      setCurrentUser(res.data.user);
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === res.data.user.id ? res.data.user : u)),
        activityLogs: [res.data.activity, ...prev.activityLogs],
      }));
      pushToast('Profile saved and changes logged.');
      return { ok: true };
    },
    [apiFetch, pushToast],
  );

  const refreshDatabaseAudit = useCallback(async () => {
    if (!sessionToken) return;
    const [actRes, rcpRes, dirRes] = await Promise.all([
      apiFetch<{ activityLogs: ActivityLog[] }>('/api/activity?limit=400'),
      apiFetch<{ receipts: TransactionReceipt[] }>('/api/receipts'),
      isAdmin ? apiFetch<{ users: UserDirectoryRecord[] }>('/api/admin/users') : Promise.resolve(null),
    ]);
    setState((prev) => ({
      ...prev,
      activityLogs: actRes.ok ? actRes.data.activityLogs : prev.activityLogs,
      receipts: rcpRes.ok ? rcpRes.data.receipts : prev.receipts,
    }));
    if (dirRes && dirRes.ok) {
      setUserDirectory(dirRes.data.users);
    }
  }, [sessionToken, isAdmin, apiFetch]);

  const exportDatabaseBackup = useCallback(async (): Promise<boolean> => {
    if (!isAdmin || !sessionToken) return false;
    try {
      const res = await fetch('/api/admin/database/export', {
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        pushToast('Failed to export database backup.', 'error');
        return false;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `janes-world-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      pushToast('Database backup downloaded (passwords and tokens excluded).');
      void refreshDatabaseAudit();
      return true;
    } catch {
      pushToast('Network error while exporting database.', 'error');
      return false;
    }
  }, [isAdmin, sessionToken, pushToast, refreshDatabaseAudit]);

  const loginUser = useCallback(
    async (identifier: string, password: string, _method: AuthMethod): Promise<AuthResult> => {
      const res = await apiFetch<AuthResponseBody>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: identifier.trim(), password }),
      });
      if (!res.ok) {
        if (res.requiresVerification && res.pendingEmail) {
          setPendingVerification({
            email: res.pendingEmail,
            name: res.pendingName || '',
          });
          return {
            ok: false,
            error: res.error,
            requiresVerification: true,
            pendingEmail: res.pendingEmail,
            pendingName: res.pendingName,
          };
        }
        return { ok: false, error: res.error };
      }
      setPendingVerification(null);
      applyAuthSession(res.data, 'home');
      pushToast(`Welcome back, ${res.data.user.name}.`);
      return { ok: true };
    },
    [apiFetch, applyAuthSession, pushToast],
  );

  const sendPhoneOtp = useCallback(
    async (
      phone: string,
      name?: string,
      referralCodeUsed?: string,
      username?: string,
    ): Promise<OtpSendResult> => {
      const res = await apiFetch<{ sent: boolean; previewOtp?: string; expiresInSeconds?: number }>(
        '/api/auth/otp/send',
        {
          method: 'POST',
          body: JSON.stringify({
            phone: phone.trim(),
            name: name?.trim(),
            username: username?.trim(),
            referralCodeUsed: referralCodeUsed || capturedRefCode,
          }),
        },
      );
      if (!res.ok) return { ok: false, error: res.error };
      return {
        ok: true,
        previewOtp: res.data.previewOtp,
        expiresInSeconds: res.data.expiresInSeconds,
      };
    },
    [apiFetch, capturedRefCode],
  );

  const verifyPhoneOtp = useCallback(
    async (phone: string, code: string): Promise<AuthResult> => {
      const res = await apiFetch<AuthResponseBody>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), code: code.trim() }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyAuthSession(res.data, 'home');
      pushToast(`Phone verified. Welcome to Jane's World, ${res.data.user.name}!`);
      return { ok: true };
    },
    [apiFetch, applyAuthSession, pushToast],
  );

  const loginWithGoogle = useCallback(
    async (email: string, name: string, referralCodeUsed?: string): Promise<AuthResult> => {
      const res = await apiFetch<AuthResponseBody>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          referralCodeUsed: referralCodeUsed || capturedRefCode,
        }),
      });
      if (!res.ok) {
        if (res.requiresVerification && res.pendingEmail) {
          setPendingVerification({
            email: res.pendingEmail,
            name: res.pendingName || '',
          });
        }
        return {
          ok: false,
          error: res.error,
          requiresVerification: res.requiresVerification,
          pendingEmail: res.pendingEmail,
          pendingName: res.pendingName,
        };
      }
      setPendingVerification(null);
      applyAuthSession(res.data, 'home');
      pushToast(`Google account connected. Welcome, ${res.data.user.name}!`);
      return { ok: true };
    },
    [apiFetch, capturedRefCode, applyAuthSession, pushToast],
  );

  const loginAdmin = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const res = await apiFetch<AuthResponseBody>('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) return { ok: false, error: res.error };
      applyAuthSession(res.data, 'admin');
      pushToast('Signed in to Jane’s World Admin Console.');
      return { ok: true };
    },
    [apiFetch, applyAuthSession, pushToast],
  );

  const logout = useCallback(async () => {
    if (sessionToken) {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    }
    clearSessionState();
    pushToast('You have been logged out securely.', 'info');
  }, [sessionToken, apiFetch, clearSessionState, pushToast]);

  // --- User Actions (server validates ownership & authoritative pricing/math) ---
  const createAppointment = useCallback(
    async (input: CreateAppointmentInput): Promise<Appointment | null> => {
      if (!currentUser) {
        pushToast('Please log in before booking an appointment.', 'error');
        return null;
      }
      const res = await apiFetch<{ appointment: Appointment }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return null;
      }
      const apt = res.data.appointment;
      setState((prev) => ({
        ...prev,
        appointments: [apt, ...prev.appointments],
        referrals: prev.referrals.map((r) =>
          r.referredUserId === currentUser.id ? { ...r, status: 'booked' } : r,
        ),
      }));
      pushToast('Appointment reserved! Complete your 60% upfront deposit to lock your slot.');
      return apt;
    },
    [currentUser, apiFetch, pushToast],
  );

  const requestReschedule = useCallback(
    async (appointmentId: string, newDate: string, newTime: string): Promise<boolean> => {
      const res = await apiFetch<{ appointment: Appointment }>(
        `/api/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
        {
          method: 'PATCH',
          body: JSON.stringify({ newDate, newTime }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId ? res.data.appointment : apt,
        ),
      }));
      pushToast('Reschedule request sent for Admin confirmation.');
      return true;
    },
    [apiFetch, pushToast],
  );

  const cancelAppointment = useCallback(
    async (appointmentId: string): Promise<boolean> => {
      const res = await apiFetch<{ appointment: Appointment }>(
        `/api/appointments/${encodeURIComponent(appointmentId)}/cancel`,
        { method: 'PATCH' },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId ? res.data.appointment : apt,
        ),
      }));
      pushToast(
        'Appointment cancelled. If you made a payment, you can request a refund (5% fee applies).',
        'info',
      );
      return true;
    },
    [apiFetch, pushToast],
  );

  const updateBalanceDueDate = useCallback(
    async (appointmentId: string, dueDate: string): Promise<boolean> => {
      const res = await apiFetch<{ appointment: Appointment }>(
        `/api/appointments/${encodeURIComponent(appointmentId)}/schedule-balance`,
        {
          method: 'PATCH',
          body: JSON.stringify({ dueDate }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId ? res.data.appointment : apt,
        ),
      }));
      pushToast('Balance payment date scheduled.');
      return true;
    },
    [apiFetch, pushToast],
  );

  const submitPayment = useCallback(
    async (input: SubmitPaymentInput): Promise<PaymentRecord | null> => {
      const res = await apiFetch<{
        payment: PaymentRecord;
        receipt?: TransactionReceipt;
        appointment: Appointment;
      }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return null;
      }
      setState((prev) => ({
        ...prev,
        payments: [res.data.payment, ...prev.payments],
        receipts: res.data.receipt ? [res.data.receipt, ...prev.receipts] : prev.receipts,
        appointments: prev.appointments.map((a) =>
          a.id === res.data.appointment.id ? res.data.appointment : a,
        ),
      }));
      pushToast(
        res.data.receipt
          ? `Payment submitted & Receipt ${res.data.receipt.receiptNumber} saved!`
          : 'Payment submitted! Awaiting Admin confirmation.',
      );
      return res.data.payment;
    },
    [apiFetch, pushToast],
  );

  const requestRefund = useCallback(
    async (input: SubmitRefundInput): Promise<RefundRequest | null> => {
      const res = await apiFetch<{ refund: RefundRequest; appointment: Appointment }>(
        '/api/refunds',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return null;
      }
      setState((prev) => ({
        ...prev,
        refunds: [res.data.refund, ...prev.refunds],
        appointments: prev.appointments.map((a) =>
          a.id === res.data.appointment.id ? res.data.appointment : a,
        ),
      }));
      pushToast('Refund request submitted with 5% fee calculated. Awaiting Admin confirmation.');
      return res.data.refund;
    },
    [apiFetch, pushToast],
  );

  const submitReview = useCallback(
    async (input: {
      serviceId: string;
      stylistId?: string;
      appointmentId?: string;
      rating: number;
      comment: string;
    }): Promise<ServiceReview | null> => {
      const res = await apiFetch<{
        review: ServiceReview;
        service: ServiceItem;
        stylist?: Stylist;
      }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return null;
      }
      setState((prev) => ({
        ...prev,
        reviews: [res.data.review, ...prev.reviews],
        services: prev.services.map((s) => (s.id === res.data.service.id ? res.data.service : s)),
        stylists: res.data.stylist
          ? prev.stylists.map((st) => (st.id === res.data.stylist!.id ? res.data.stylist! : st))
          : prev.stylists,
      }));
      pushToast('Thank you! Your service review is now live.');
      return res.data.review;
    },
    [apiFetch, pushToast],
  );

  const submitInquiry = useCallback(
    async (input: {
      name: string;
      contact: string;
      subject: string;
      message: string;
    }): Promise<Inquiry | null> => {
      const res = await apiFetch<{ inquiry: Inquiry }>('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return null;
      }
      setState((prev) => ({ ...prev, inquiries: [res.data.inquiry, ...prev.inquiries] }));
      pushToast('Inquiry received! Our team will respond shortly.');
      return res.data.inquiry;
    },
    [apiFetch, pushToast],
  );

  // --- Admin Actions (enforced server-side by requireAdmin) ---
  const adminConfirmPayment = useCallback(
    async (
      paymentId: string,
      decision: 'confirmed' | 'rejected',
      note?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{
        payment: PaymentRecord;
        receipt?: TransactionReceipt;
        appointment?: Appointment;
      }>(`/api/admin/payments/${encodeURIComponent(paymentId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, note }),
      });
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === paymentId ? res.data.payment : p)),
        receipts: res.data.receipt
          ? prev.receipts.map((r) => (r.id === res.data.receipt!.id ? res.data.receipt! : r))
          : prev.receipts,
        appointments: res.data.appointment
          ? prev.appointments.map((apt) =>
              apt.id === res.data.appointment!.id ? res.data.appointment! : apt,
            )
          : prev.appointments,
      }));
      pushToast(
        decision === 'confirmed' ? 'Payment & receipt confirmed.' : 'Payment marked rejected.',
      );
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminConfirmAppointment = useCallback(
    async (
      appointmentId: string,
      decision: 'confirmed' | 'completed' | 'cancelled',
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ appointment: Appointment }>(
        `/api/admin/appointments/${encodeURIComponent(appointmentId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      const updated = res.data.appointment;
      setState((prev) => {
        const previous = prev.appointments.find((a) => a.id === appointmentId);
        return {
          ...prev,
          appointments: prev.appointments.map((a) => (a.id === appointmentId ? updated : a)),
          stylists:
            decision === 'completed' && previous && previous.status !== 'completed'
              ? prev.stylists.map((st) =>
                  st.id === updated.stylistId
                    ? { ...st, completedJobs: st.completedJobs + 1 }
                    : st,
                )
              : prev.stylists,
        };
      });
      pushToast(`Appointment marked ${decision}.`);
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminConfirmReschedule = useCallback(
    async (appointmentId: string, approve: boolean): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ appointment: Appointment }>(
        `/api/admin/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
        {
          method: 'PATCH',
          body: JSON.stringify({ approve }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((apt) =>
          apt.id === appointmentId ? res.data.appointment : apt,
        ),
      }));
      pushToast(
        approve ? 'Reschedule confirmed with new slot.' : 'Reschedule request declined; original slot kept.',
      );
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminConfirmRefund = useCallback(
    async (
      refundId: string,
      decision: 'confirmed' | 'rejected',
      note?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ refund: RefundRequest; appointment?: Appointment }>(
        `/api/admin/refunds/${encodeURIComponent(refundId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision, note }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        refunds: prev.refunds.map((r) => (r.id === refundId ? res.data.refund : r)),
        appointments: res.data.appointment
          ? prev.appointments.map((a) =>
              a.id === res.data.appointment!.id ? res.data.appointment! : a,
            )
          : prev.appointments,
      }));
      pushToast(
        decision === 'confirmed'
          ? 'Refund confirmed (5% fee retained).'
          : 'Refund request rejected.',
      );
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminSaveService = useCallback(
    async (
      service: Omit<ServiceItem, 'id' | 'rating' | 'reviewCount'> & { id?: string },
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const isEdit = Boolean(service.id);
      const res = await apiFetch<{ service: ServiceItem }>(
        isEdit ? `/api/admin/services/${encodeURIComponent(service.id!)}` : '/api/admin/services',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(service),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        services: isEdit
          ? prev.services.map((s) => (s.id === res.data.service.id ? res.data.service : s))
          : [res.data.service, ...prev.services],
      }));
      pushToast(isEdit ? 'Service & pricing updated.' : 'New service added to Jane’s World.');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminDeleteService = useCallback(
    async (serviceId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ ok: boolean }>(
        `/api/admin/services/${encodeURIComponent(serviceId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        services: prev.services.filter((s) => s.id !== serviceId),
      }));
      pushToast('Service removed.', 'info');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminSaveCatalogProduct = useCallback(
    async (product: Omit<CatalogProduct, 'id'> & { id?: string }): Promise<boolean> => {
      if (!isAdmin) return false;
      const isEdit = Boolean(product.id);
      const res = await apiFetch<{ product: CatalogProduct }>(
        isEdit ? `/api/admin/catalog/${encodeURIComponent(product.id!)}` : '/api/admin/catalog',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(product),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        catalog: isEdit
          ? prev.catalog.map((p) => (p.id === res.data.product.id ? res.data.product : p))
          : [res.data.product, ...prev.catalog],
      }));
      pushToast(isEdit ? 'Catalog product updated.' : 'New hair/product added to catalog.');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminDeleteCatalogProduct = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ ok: boolean }>(
        `/api/admin/catalog/${encodeURIComponent(productId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        catalog: prev.catalog.filter((p) => p.id !== productId),
      }));
      pushToast('Catalog item removed.', 'info');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminSaveStylist = useCallback(
    async (
      stylist: Omit<Stylist, 'id' | 'rating' | 'reviewCount' | 'completedJobs'> & { id?: string },
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const isEdit = Boolean(stylist.id);
      const res = await apiFetch<{ stylist: Stylist }>(
        isEdit ? `/api/admin/stylists/${encodeURIComponent(stylist.id!)}` : '/api/admin/stylists',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(stylist),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        stylists: isEdit
          ? prev.stylists.map((st) => (st.id === res.data.stylist.id ? res.data.stylist : st))
          : [...prev.stylists, res.data.stylist],
      }));
      pushToast(isEdit ? 'Stylist profile updated.' : 'New stylist added to the team!');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminResolveInquiry = useCallback(
    async (inquiryId: string, reply: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ inquiry: Inquiry }>(
        `/api/admin/inquiries/${encodeURIComponent(inquiryId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ reply }),
        },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        inquiries: prev.inquiries.map((inq) => (inq.id === inquiryId ? res.data.inquiry : inq)),
      }));
      pushToast('Inquiry marked resolved.');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
  );

  const adminDeleteReview = useCallback(
    async (reviewId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = await apiFetch<{ ok: boolean }>(
        `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) {
        pushToast(res.error, 'error');
        return false;
      }
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== reviewId),
      }));
      pushToast('Review removed.', 'info');
      return true;
    },
    [isAdmin, apiFetch, pushToast],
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
    adminStatus,
    refreshAdminStatus,
    setupAdmin,
    loginUser,
    sendPhoneOtp,
    verifyPhoneOtp,
    loginWithGoogle,
    registerUser,
    loginAdmin,
    logout,
    verificationNotice,
    dismissVerificationNotice,
    pendingVerification,
    clearPendingVerification,
    verifyEmailToken,
    verifyEmailCode,
    resendVerificationEmail,
    updateProfile,
    users: state.users,
    services: state.services,
    catalog: state.catalog,
    stylists: state.stylists,
    appointments: state.appointments,
    payments: state.payments,
    receipts: state.receipts,
    refunds: state.refunds,
    reviews: state.reviews,
    referrals: state.referrals,
    inquiries: state.inquiries,
    activityLogs: state.activityLogs,
    userDirectory,
    refreshDatabaseAudit,
    exportDatabaseBackup,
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
