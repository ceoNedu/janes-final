export type UserRole = 'user' | 'admin';

export type AuthMethod = 'email' | 'phone' | 'google';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  authMethod: AuthMethod;
  referralCode: string;
  referredByCode?: string;
  avatarUrl?: string;
  joinedAt: string;
  updatedAt?: string;
  lastLoginAt?: string;
  lastActiveAt?: string;
  loginCount?: number;
  emailVerified?: boolean;
  emailVerificationTokenHash?: string;
  emailVerificationExpiresAt?: number;
  emailVerificationCodeHash?: string;
  emailVerificationCodeExpiresAt?: number;
  emailVerificationCodeAttempts?: number;
}

export interface ActivityChange {
  field: string;
  before: string | number | boolean | null;
  after: string | number | boolean | null;
}

export type ActivityEntityType =
  | 'user'
  | 'appointment'
  | 'payment'
  | 'receipt'
  | 'refund'
  | 'review'
  | 'inquiry'
  | 'service'
  | 'catalog'
  | 'stylist'
  | 'page'
  | 'system';

export interface ActivityLog {
  id: string;
  userId?: string;
  userName: string;
  username?: string;
  userRole: UserRole | 'guest';
  action: string;
  entityType: ActivityEntityType;
  entityId?: string;
  description: string;
  changes?: ActivityChange[];
  metadata?: Record<string, string | number | boolean | null>;
  ipHash?: string;
  userAgent?: string;
  createdAt: string;
}

export type ReceiptStatus = 'pending_verification' | 'confirmed' | 'rejected';

export interface TransactionReceipt {
  id: string;
  receiptNumber: string;
  paymentId: string;
  appointmentId: string;
  userId: string;
  userName: string;
  username?: string;
  userEmail?: string;
  userPhone?: string;
  serviceName: string;
  stylistName?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  paymentType: PaymentType;
  method: PaymentMethod;
  amount: number;
  totalAppointmentAmount?: number;
  totalPaidToDate?: number;
  remainingBalance?: number;
  currency: 'NGN';
  reference: string;
  transferSenderName?: string;
  receiptImage?: string;
  cardBrand?: string;
  cardLast4?: string;
  status: ReceiptStatus;
  adminNote?: string;
  confirmedByUserId?: string;
  confirmedByName?: string;
  issuedAt: string;
  confirmedAt?: string;
  updatedAt: string;
}

export interface UserDirectoryRecord {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  authMethod: AuthMethod;
  referralCode: string;
  referredByCode?: string;
  emailVerified: boolean;
  joinedAt: string;
  updatedAt?: string;
  lastLoginAt?: string;
  lastActiveAt?: string;
  loginCount: number;
  appointmentCount: number;
  confirmedSpent: number;
  receiptCount: number;
  activityCount: number;
}

export interface EmailVerificationNotice {
  sent: boolean;
  mode: 'sent' | 'preview' | 'failed';
  provider?: 'smtp' | 'resend';
  to: string;
  subject: string;
  message: string;
  verifyUrl?: string;
  previewCode?: string;
  error?: string;
}

export type ServiceCategory =
  | 'Wigs & Frontals'
  | 'Braids'
  | 'Styling'
  | 'Hair Care'
  | 'Haircuts';

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  description: string;
  priceMin: number;
  priceMax: number;
  durationMins: number;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  active: boolean;
  tiers?: { label: string; price: number }[];
}

export type CatalogCategory =
  | 'Wigs'
  | 'Hair Bundles'
  | 'Attachments'
  | 'Hair Care Products';

export interface CatalogProduct {
  id: string;
  name: string;
  category: CatalogCategory;
  description: string;
  price: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  lengthOrSize: string;
}

export interface Stylist {
  id: string;
  name: string;
  title: string;
  specialties: ServiceCategory[];
  experienceYears: number;
  bio: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  completedJobs: number;
  recommended: boolean;
  active: boolean;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'reschedule_requested'
  | 'completed'
  | 'cancelled';

export type AppointmentPaymentStatus =
  | 'unpaid'
  | 'deposit_pending'
  | 'deposit_confirmed'
  | 'fully_paid'
  | 'refund_requested'
  | 'refunded';

export interface Appointment {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  selectedTierLabel?: string;
  servicePrice: number;
  catalogAddOnId?: string;
  catalogAddOnName?: string;
  catalogAddOnPrice: number;
  stylistId: string;
  stylistName: string;
  date: string;
  time: string;
  requestedDate?: string;
  requestedTime?: string;
  totalAmount: number;
  depositAmount: number; // 60% upfront
  balanceAmount: number; // 40% balance
  amountPaidConfirmed: number;
  balanceDueDate?: string;
  notes?: string;
  status: AppointmentStatus;
  paymentStatus: AppointmentPaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export type PaymentType = 'deposit_60' | 'balance_40' | 'full_100';
export type PaymentMethod = 'bank_transfer' | 'card_simulated';
export type PaymentStatus = 'pending' | 'confirmed' | 'rejected';

export interface PaymentRecord {
  id: string;
  appointmentId: string;
  serviceName: string;
  userId: string;
  userName: string;
  type: PaymentType;
  method: PaymentMethod;
  amount: number;
  reference: string;
  transferSenderName?: string;
  receiptImage?: string;
  cardBrand?: string;
  cardLast4?: string;
  status: PaymentStatus;
  adminNote?: string;
  createdAt: string;
  confirmedAt?: string;
}

export type RefundStatus = 'pending' | 'confirmed' | 'rejected';

export interface RefundRequest {
  id: string;
  appointmentId: string;
  serviceName: string;
  paymentId?: string;
  userId: string;
  userName: string;
  grossPaid: number;
  refundFeePercent: 5;
  refundFeeAmount: number;
  netRefundAmount: number;
  reason: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: RefundStatus;
  adminNote?: string;
  createdAt: string;
  confirmedAt?: string;
}

export interface ServiceReview {
  id: string;
  userId: string;
  userName: string;
  serviceId: string;
  serviceName: string;
  stylistId?: string;
  stylistName?: string;
  appointmentId?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerUserId: string;
  referrerCode: string;
  referredUserId: string;
  referredName: string;
  status: 'registered' | 'booked';
  createdAt: string;
}

export interface Inquiry {
  id: string;
  userId?: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  adminReply?: string;
  createdAt: string;
}

export type PageId =
  | 'home'
  | 'services'
  | 'catalog'
  | 'book'
  | 'appointments'
  | 'payments'
  | 'account'
  | 'contact'
  | 'admin';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface BookingPrefill {
  serviceId?: string;
  stylistId?: string;
  catalogProductId?: string;
  serviceCategory?: ServiceCategory;
  catalogCategory?: CatalogCategory;
}
