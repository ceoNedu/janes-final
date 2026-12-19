import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CreditCard,
  Database,
  LayoutDashboard,
  MessageSquare,
  Plus,
  RotateCcw,
  Scissors,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { PHOTOS } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { CatalogCategory, CatalogProduct, ServiceCategory, ServiceItem, Stylist } from '../types';
import {
  compressImageFile,
  formatDateShort,
  formatNaira,
  formatPriceRange,
  isValidImageUrl,
  paginate,
} from '../utils/format';
import { AdminDatabasePanel } from './AdminDatabasePanel';
import { StudioImage } from './StudioImage';

type AdminTab =
  | 'overview'
  | 'payments'
  | 'appointments'
  | 'reschedules'
  | 'refunds'
  | 'services'
  | 'catalog'
  | 'stylists'
  | 'inquiries'
  | 'database';

const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Wigs & Frontals',
  'Braids',
  'Styling',
  'Hair Care',
  'Haircuts',
];

const CATALOG_CATEGORIES: CatalogCategory[] = [
  'Wigs',
  'Hair Bundles',
  'Attachments',
  'Hair Care Products',
];

const PAGE_SIZE = 10;

export function AdminDashboard() {
  const {
    isAdmin,
    users,
    services,
    catalog,
    stylists,
    appointments,
    payments,
    refunds,
    inquiries,
    reviews,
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
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [aptPage, setAptPage] = useState(1);

  // Service form
  const [editingServiceId, setEditingServiceId] = useState<string | undefined>(undefined);
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>('Braids');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPriceMin, setSvcPriceMin] = useState('15000');
  const [svcPriceMax, setSvcPriceMax] = useState('15000');
  const [svcDuration, setSvcDuration] = useState('120');
  const [svcImage, setSvcImage] = useState(PHOTOS.classicBraid);
  const [svcFeatured, setSvcFeatured] = useState(false);

  // Catalog form
  const [editingProductId, setEditingProductId] = useState<string | undefined>(undefined);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<CatalogCategory>('Wigs');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('85000');
  const [prodStock, setProdStock] = useState('10');
  const [prodSize, setProdSize] = useState('18 inches');
  const [prodImage, setProdImage] = useState(PHOTOS.longWavyHair);

  // Stylist form
  const [editingStylistId, setEditingStylistId] = useState<string | undefined>(undefined);
  const [styName, setStyName] = useState('');
  const [styTitle, setStyTitle] = useState('Senior Hairstylist');
  const [styYears, setStyYears] = useState('5');
  const [styBio, setStyBio] = useState('');
  const [styImage, setStyImage] = useState(PHOTOS.stylistAmaka);
  const [stySpecialties, setStySpecialties] = useState<ServiceCategory[]>(['Braids']);
  const [styRecommended, setStyRecommended] = useState(true);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === 'pending'),
    [payments],
  );
  const pendingReschedules = useMemo(
    () => appointments.filter((a) => a.status === 'reschedule_requested'),
    [appointments],
  );
  const pendingRefunds = useMemo(
    () => refunds.filter((r) => r.status === 'pending'),
    [refunds],
  );
  const pendingAppointments = useMemo(
    () => appointments.filter((a) => a.status === 'pending'),
    [appointments],
  );
  const openInquiries = useMemo(
    () => inquiries.filter((i) => i.status === 'open'),
    [inquiries],
  );

  const confirmedRevenue = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'confirmed')
        .reduce((sum, p) => sum + p.amount, 0),
    [payments],
  );
  const pendingRevenue = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'pending')
        .reduce((sum, p) => sum + p.amount, 0),
    [payments],
  );
  const totalRefundFeesRetained = useMemo(
    () =>
      refunds
        .filter((r) => r.status === 'confirmed')
        .reduce((sum, r) => sum + r.refundFeeAmount, 0),
    [refunds],
  );

  const categoryBreakdown = useMemo(() => {
    return SERVICE_CATEGORIES.map((cat) => {
      const bookings = appointments.filter((a) => a.serviceCategory === cat).length;
      const serviceCount = services.filter((s) => s.category === cat).length;
      return { category: cat, bookings, serviceCount };
    });
  }, [appointments, services]);

  const maxBarValue = Math.max(
    1,
    ...categoryBreakdown.map((item) => (appointments.length > 0 ? item.bookings : item.serviceCount)),
  );

  const pagedAppointments = useMemo(
    () => paginate(appointments, aptPage, PAGE_SIZE),
    [appointments, aptPage],
  );

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-2">
        <h1 className="font-display text-2xl font-bold text-[#231714]">Access Restricted</h1>
        <p className="text-sm text-[#665550]">
          Please sign in via the Admin Login portal to manage Jane&apos;s World operations.
        </p>
      </div>
    );
  }

  const handleImageFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 900, 0.8);
      setter(dataUrl);
      pushToast('Photo uploaded and optimized.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to upload image.', 'error');
    }
  };

  const resetServiceForm = () => {
    setEditingServiceId(undefined);
    setSvcName('');
    setSvcCategory('Braids');
    setSvcDesc('');
    setSvcPriceMin('15000');
    setSvcPriceMax('15000');
    setSvcDuration('120');
    setSvcImage(PHOTOS.classicBraid);
    setSvcFeatured(false);
  };

  const loadServiceForEdit = (svc: ServiceItem) => {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcCategory(svc.category);
    setSvcDesc(svc.description);
    setSvcPriceMin(String(svc.priceMin));
    setSvcPriceMax(String(svc.priceMax));
    setSvcDuration(String(svc.durationMins));
    setSvcImage(svc.imageUrl);
    setSvcFeatured(svc.featured);
  };

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const min = Math.max(0, Number(svcPriceMin) || 0);
    const max = Math.max(min, Number(svcPriceMax) || min);
    const ok = await adminSaveService({
      id: editingServiceId,
      name: svcName.trim(),
      category: svcCategory,
      description: svcDesc.trim(),
      priceMin: min,
      priceMax: max,
      durationMins: Math.max(15, Number(svcDuration) || 60),
      imageUrl: svcImage.trim() || PHOTOS.classicBraid,
      featured: svcFeatured,
      active: true,
    });
    if (ok) resetServiceForm();
  };

  const resetProductForm = () => {
    setEditingProductId(undefined);
    setProdName('');
    setProdCategory('Wigs');
    setProdDesc('');
    setProdPrice('85000');
    setProdStock('10');
    setProdSize('18 inches');
    setProdImage(PHOTOS.longWavyHair);
  };

  const loadProductForEdit = (prod: CatalogProduct) => {
    setEditingProductId(prod.id);
    setProdName(prod.name);
    setProdCategory(prod.category);
    setProdDesc(prod.description);
    setProdPrice(String(prod.price));
    setProdStock(String(prod.stock));
    setProdSize(prod.lengthOrSize);
    setProdImage(prod.imageUrl);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await adminSaveCatalogProduct({
      id: editingProductId,
      name: prodName.trim(),
      category: prodCategory,
      description: prodDesc.trim(),
      price: Math.max(0, Number(prodPrice) || 0),
      stock: Math.max(0, Number(prodStock) || 0),
      lengthOrSize: prodSize.trim() || 'Standard',
      imageUrl: prodImage.trim() || PHOTOS.longWavyHair,
      featured: true,
    });
    if (ok) resetProductForm();
  };

  const resetStylistForm = () => {
    setEditingStylistId(undefined);
    setStyName('');
    setStyTitle('Senior Hairstylist');
    setStyYears('5');
    setStyBio('');
    setStyImage(PHOTOS.stylistAmaka);
    setStySpecialties(['Braids']);
    setStyRecommended(true);
  };

  const loadStylistForEdit = (st: Stylist) => {
    setEditingStylistId(st.id);
    setStyName(st.name);
    setStyTitle(st.title);
    setStyYears(String(st.experienceYears));
    setStyBio(st.bio);
    setStyImage(st.imageUrl);
    setStySpecialties(st.specialties);
    setStyRecommended(st.recommended);
  };

  const toggleSpecialty = (cat: ServiceCategory) => {
    setStySpecialties((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleStylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!styName.trim()) return;
    const ok = await adminSaveStylist({
      id: editingStylistId,
      name: styName.trim(),
      title: styTitle.trim(),
      specialties: stySpecialties.length > 0 ? stySpecialties : ['Styling'],
      experienceYears: Math.max(1, Number(styYears) || 1),
      bio: styBio.trim(),
      imageUrl: styImage.trim() || PHOTOS.stylistAmaka,
      recommended: styRecommended,
      active: true,
    });
    if (ok) resetStylistForm();
  };

  const navItems: {
    id: AdminTab;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'payments', label: 'Confirm Payments', count: pendingPayments.length, icon: CreditCard },
    { id: 'appointments', label: 'Appointments', count: pendingAppointments.length, icon: Calendar },
    { id: 'reschedules', label: 'Reschedules', count: pendingReschedules.length, icon: Calendar },
    { id: 'refunds', label: 'Confirm Refunds', count: pendingRefunds.length, icon: RotateCcw },
    { id: 'services', label: 'Services & Pricing', icon: Scissors },
    { id: 'catalog', label: 'Catalog Manager', icon: ShoppingBag },
    { id: 'stylists', label: 'Stylists & Barbers', icon: Users },
    { id: 'inquiries', label: 'Inquiries & Reviews', count: openInquiries.length, icon: MessageSquare },
    { id: 'database', label: 'Users & Activity', icon: Database },
  ];

  const totalActionItems =
    pendingPayments.length +
    pendingAppointments.length +
    pendingReschedules.length +
    pendingRefunds.length +
    openInquiries.length;

  return (
    <div className="view-enter bg-[#FAF7F5] min-h-[calc(100vh-4rem)] py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-7 items-start">
        {/* Deep Espresso Studio Sidebar */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl bg-[#1B120F] text-white p-4 space-y-5 shadow-sm">
          <div className="px-2.5 pt-2 pb-3 border-b border-white/10">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              Studio Operations
            </p>
            <p className="text-[11px] text-white/60 mt-0.5">
              Unisex · Women, Men &amp; Kids
            </p>
          </div>

          <nav aria-label="Admin sections" className="space-y-1">
            {navItems.map(({ id, label, count, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#E04843] text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </span>
                  {count !== undefined && count > 0 && (
                    <span
                      className={`tabular-nums text-[11px] font-bold ${
                        active ? 'text-white' : 'text-[#F89C98]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="px-3 pt-3 border-t border-white/10 text-[11px] text-white/55 flex items-center justify-between tabular-nums">
            <span>Action queue</span>
            <span className="font-semibold text-white/90">{totalActionItems} open</span>
          </div>
        </aside>

        {/* Main Operations Canvas */}
        <main className="lg:col-span-9 space-y-7 min-w-0">
          {tab === 'overview' && (
            <div className="space-y-7">
              {/* Executive Studio Welcome Banner */}
              <div className="rounded-2xl overflow-hidden grid md:grid-cols-12 bg-white border border-[#E8E0DC]">
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#C53631]">
                      Jane&apos;s World Command Center
                    </p>
                    <h1 className="font-display text-3xl font-bold text-[#231714] tracking-tight text-balance">
                      Keep every chair, deposit, and stylist running smoothly.
                    </h1>
                    <p className="text-sm text-[#665550]">
                      {totalActionItems > 0
                        ? `You have ${totalActionItems} open item${totalActionItems > 1 ? 's' : ''} waiting for confirmation.`
                        : 'All payments, reschedules, and refunds are caught up right now.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('services')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#231714] hover:bg-[#E04843] text-white text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Service
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('catalog')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E8E0DC] hover:border-[#231714] text-[#231714] text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Catalog Hair
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('stylists')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E8E0DC] hover:border-[#231714] text-[#231714] text-xs font-semibold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Stylist / Barber
                    </button>
                  </div>
                </div>

                <div className="md:col-span-5 min-h-[200px] hidden md:block">
                  <StudioImage
                    src={PHOTOS.salonInterior}
                    alt="Jane's World modern unisex salon interior"
                    containerClassName="w-full h-full"
                    subLabel="Live Studio Roster"
                    priceLabel={`${services.length} Services · ${stylists.length} Pros`}
                  />
                </div>
              </div>

              {/* Crisp KPI Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Confirmed Revenue',
                    val: formatNaira(confirmedRevenue),
                    sub: `${formatNaira(pendingRevenue)} pending`,
                    accent: 'text-[#0F766E]',
                  },
                  {
                    label: 'Registered Users',
                    val: String(users.length),
                    sub: `${appointments.length} total bookings`,
                    accent: 'text-[#231714]',
                  },
                  {
                    label: 'Pending Actions',
                    val: String(totalActionItems),
                    sub: `${pendingPayments.length} payments · ${pendingReschedules.length} resched.`,
                    accent: 'text-[#C53631]',
                  },
                  {
                    label: '5% Refund Fees',
                    val: formatNaira(totalRefundFeesRetained),
                    sub: `${refunds.length} refund requests`,
                    accent: 'text-[#231714]',
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-white border border-[#E8E0DC] p-5 space-y-1.5"
                  >
                    <p className="text-xs font-medium text-[#665550]">{kpi.label}</p>
                    <p className={`font-display text-2xl font-bold tabular-nums ${kpi.accent}`}>
                      {kpi.val}
                    </p>
                    <p className="text-[11px] text-[#806F69] tabular-nums">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Studio Category Analytics + Quick Action Queue */}
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 rounded-2xl bg-white border border-[#E8E0DC] p-6 space-y-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-[#231714]">
                      {appointments.length > 0 ? 'Bookings by Department' : 'Menu Coverage by Department'}
                    </h2>
                    <span className="text-xs text-[#665550] tabular-nums">
                      Unisex Mix
                    </span>
                  </div>

                  <div className="space-y-4">
                    {categoryBreakdown.map((item) => {
                      const val = appointments.length > 0 ? item.bookings : item.serviceCount;
                      const pct = Math.max(8, Math.round((val / maxBarValue) * 100));
                      const isGrooming = item.category === 'Haircuts';
                      return (
                        <div key={item.category} className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#231714]">{item.category}</span>
                            <span className="text-[#665550] tabular-nums">
                              {appointments.length > 0
                                ? `${item.bookings} bookings`
                                : `${item.serviceCount} services`}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#F3ECE6] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isGrooming ? 'bg-[#0F766E]' : 'bg-[#E04843]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-2xl bg-white border border-[#E8E0DC] p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#231714]">
                    Confirmation Queues
                  </h2>
                  <div className="divide-y divide-[#F0EAE7]">
                    {[
                      {
                        label: 'Payments waiting confirmation',
                        count: pendingPayments.length,
                        target: 'payments' as AdminTab,
                      },
                      {
                        label: 'Appointments awaiting confirmation',
                        count: pendingAppointments.length,
                        target: 'appointments' as AdminTab,
                      },
                      {
                        label: 'Reschedule requests to review',
                        count: pendingReschedules.length,
                        target: 'reschedules' as AdminTab,
                      },
                      {
                        label: 'Refund requests (5% fee deducted)',
                        count: pendingRefunds.length,
                        target: 'refunds' as AdminTab,
                      },
                      {
                        label: 'Open customer inquiries',
                        count: openInquiries.length,
                        target: 'inquiries' as AdminTab,
                      },
                    ].map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={() => setTab(row.target)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-[#C53631] transition-colors"
                      >
                        <span className="text-sm text-[#4A3B36]">{row.label}</span>
                        <span className="inline-flex items-center gap-2 shrink-0">
                          <span
                            className={`text-sm font-bold tabular-nums ${
                              row.count > 0 ? 'text-[#C53631]' : 'text-[#806F69]'
                            }`}
                          >
                            {row.count}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#9A8A85]" aria-hidden="true" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Confirm Payments */}
          {tab === 'payments' && (
            <section className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-2xl font-bold text-[#231714]">Confirm Payments</h2>
                <span className="text-xs text-[#665550] tabular-nums">
                  {pendingPayments.length} pending
                </span>
              </div>
              {payments.length === 0 ? (
                <div className="text-sm text-[#665550] border border-[#E8E0DC] rounded-2xl p-10 bg-white text-center">
                  No payment submissions yet. Deposits submitted by users via Bank Transfer or Card
                  Checkout appear here for confirmation.
                </div>
              ) : (
                <div className="space-y-4">
                  {payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="border border-[#E8E0DC] rounded-2xl bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-[#231714]">
                            {pay.userName} · {pay.serviceName}
                          </p>
                          <p className="text-xs text-[#665550] tabular-nums">
                            {pay.method === 'bank_transfer'
                              ? `Bank Transfer · Ref: ${pay.reference} (${pay.transferSenderName || 'Sender'})`
                              : `${pay.cardBrand || 'Card'} •••• ${pay.cardLast4} · Ref: ${pay.reference}`}
                          </p>
                        </div>
                        <div className="sm:text-right">
                          <p className="font-display text-lg font-bold text-[#231714] tabular-nums">
                            {formatNaira(pay.amount)}
                          </p>
                          <p
                            className={`text-xs font-semibold capitalize ${
                              pay.status === 'confirmed'
                                ? 'text-[#0F766E]'
                                : pay.status === 'rejected'
                                  ? 'text-[#C53631]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {pay.status}
                          </p>
                        </div>
                      </div>

                      {pay.receiptImage && isValidImageUrl(pay.receiptImage) && (
                        <img
                          src={pay.receiptImage}
                          alt={`Transfer receipt from ${pay.userName}`}
                          className="max-h-44 rounded-xl border border-[#E8E0DC] object-contain"
                        />
                      )}

                      {pay.status === 'pending' && (
                        <div className="flex items-center gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => adminConfirmPayment(pay.id, 'confirmed')}
                            className="px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-semibold"
                          >
                            Confirm Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => adminConfirmPayment(pay.id, 'rejected')}
                            className="px-4 py-2 rounded-lg border border-[#E8E0DC] hover:border-[#C53631] text-[#C53631] text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Confirm Appointments */}
          {tab === 'appointments' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#231714]">All Appointments</h2>
              {appointments.length === 0 ? (
                <div className="text-sm text-[#665550] border border-[#E8E0DC] rounded-2xl p-10 bg-white text-center">
                  No appointments booked yet.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto border border-[#E8E0DC] rounded-2xl bg-white">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#FAF7F5] text-xs font-semibold text-[#665550] border-b border-[#E8E0DC]">
                        <tr>
                          <th className="py-3.5 px-4">Client / Service</th>
                          <th className="py-3.5 px-4">Stylist &amp; Slot</th>
                          <th className="py-3.5 px-4 text-right">Total / Paid</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE7]">
                        {pagedAppointments.slice.map((apt) => (
                          <tr key={apt.id} className="hover:bg-[#FAF7F5]/60">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#231714]">{apt.userName}</p>
                              <p className="text-xs text-[#665550]">{apt.serviceName}</p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#665550] tabular-nums">
                              <p className="font-medium text-[#231714]">{apt.stylistName}</p>
                              <p>
                                {formatDateShort(apt.date)} · {apt.time}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-xs">
                              <p className="font-semibold text-[#231714]">
                                {formatNaira(apt.totalAmount)}
                              </p>
                              <p className="text-[#0F766E]">
                                Paid {formatNaira(apt.amountPaidConfirmed)}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold capitalize text-[#231714]">
                              {apt.status.replace('_', ' ')}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                {apt.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() => adminConfirmAppointment(apt.id, 'confirmed')}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#231714] text-white text-[11px] font-semibold"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {apt.status === 'confirmed' && (
                                  <button
                                    type="button"
                                    onClick={() => adminConfirmAppointment(apt.id, 'completed')}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-[11px] font-semibold"
                                  >
                                    Complete
                                  </button>
                                )}
                                {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                                  <button
                                    type="button"
                                    onClick={() => adminConfirmAppointment(apt.id, 'cancelled')}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] text-[#C53631] text-[11px] font-semibold"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {pagedAppointments.totalPages > 1 && (
                    <div className="flex items-center justify-between text-xs text-[#665550]">
                      <span>
                        Page {pagedAppointments.safePage} of {pagedAppointments.totalPages}
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={pagedAppointments.safePage <= 1}
                          onClick={() => setAptPage((p) => p - 1)}
                          className="px-3 py-1.5 rounded-lg border border-[#E8E0DC] bg-white disabled:opacity-40"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          disabled={pagedAppointments.safePage >= pagedAppointments.totalPages}
                          onClick={() => setAptPage((p) => p + 1)}
                          className="px-3 py-1.5 rounded-lg border border-[#E8E0DC] bg-white disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* Confirm Reschedules */}
          {tab === 'reschedules' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#231714]">
                Confirm Reschedules
              </h2>
              {pendingReschedules.length === 0 ? (
                <div className="text-sm text-[#665550] border border-[#E8E0DC] rounded-2xl p-10 bg-white text-center">
                  No pending reschedule requests right now.
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingReschedules.map((apt) => (
                    <div
                      key={apt.id}
                      className="border border-[#E8E0DC] rounded-2xl bg-white p-5 space-y-3"
                    >
                      <p className="font-semibold text-[#231714]">
                        {apt.userName} · {apt.serviceName} ({apt.stylistName})
                      </p>
                      <div className="grid sm:grid-cols-2 gap-3 text-xs tabular-nums">
                        <div className="p-3 rounded-xl bg-[#FAF7F5] border border-[#E8E0DC]">
                          <p className="text-[#665550]">Current Slot</p>
                          <p className="font-semibold text-[#231714] mt-0.5">
                            {formatDateShort(apt.date)} · {apt.time}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#FDF0EF] border border-[#E04843]/30">
                          <p className="text-[#C53631]">Requested New Slot</p>
                          <p className="font-semibold text-[#231714] mt-0.5">
                            {apt.requestedDate ? formatDateShort(apt.requestedDate) : '—'} ·{' '}
                            {apt.requestedTime}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => adminConfirmReschedule(apt.id, true)}
                          className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
                        >
                          Approve New Slot
                        </button>
                        <button
                          type="button"
                          onClick={() => adminConfirmReschedule(apt.id, false)}
                          className="px-4 py-2 rounded-lg border border-[#E8E0DC] text-[#C53631] text-xs font-semibold"
                        >
                          Keep Original Slot
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Confirm Refunds */}
          {tab === 'refunds' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#231714]">
                Confirm Refunds (5% Fee)
              </h2>
              {refunds.length === 0 ? (
                <div className="text-sm text-[#665550] border border-[#E8E0DC] rounded-2xl p-10 bg-white text-center">
                  No refund requests submitted yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {refunds.map((r) => (
                    <div
                      key={r.id}
                      className="border border-[#E8E0DC] rounded-2xl bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#231714]">
                            {r.userName} · {r.serviceName}
                          </p>
                          <p className="text-xs text-[#665550] mt-0.5">Reason: {r.reason}</p>
                          <p className="text-xs text-[#665550] tabular-nums mt-0.5">
                            Payout: {r.bankName} · {r.accountNumber} · {r.accountName}
                          </p>
                        </div>
                        <div className="sm:text-right text-xs tabular-nums space-y-0.5">
                          <p>Gross: {formatNaira(r.grossPaid)}</p>
                          <p className="text-[#C53631]">5% Fee: −{formatNaira(r.refundFeeAmount)}</p>
                          <p className="font-display text-base font-bold text-[#0F766E]">
                            Net: {formatNaira(r.netRefundAmount)}
                          </p>
                        </div>
                      </div>
                      {r.status === 'pending' ? (
                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => adminConfirmRefund(r.id, 'confirmed')}
                            className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
                          >
                            Confirm Refund Payout
                          </button>
                          <button
                            type="button"
                            onClick={() => adminConfirmRefund(r.id, 'rejected')}
                            className="px-4 py-2 rounded-lg border border-[#E8E0DC] text-[#C53631] text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold capitalize text-[#665550]">
                          Status: {r.status}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Services & Pricing with Live Preview */}
          {tab === 'services' && (
            <section className="space-y-8">
              <div className="grid xl:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleServiceSubmit}
                  className="xl:col-span-8 border border-[#E8E0DC] rounded-2xl bg-white p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-[#231714]">
                      {editingServiceId ? 'Edit Service & Pricing' : 'Add New Service'}
                    </h2>
                    {editingServiceId && (
                      <button
                        type="button"
                        onClick={resetServiceForm}
                        className="text-xs font-semibold text-[#C53631]"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <input
                      type="text"
                      required
                      value={svcName}
                      onChange={(e) => setSvcName(e.target.value)}
                      placeholder="Service name"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                    />
                    <select
                      value={svcCategory}
                      onChange={(e) => setSvcCategory(e.target.value as ServiceCategory)}
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                    >
                      {SERVICE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      min={0}
                      value={svcPriceMin}
                      onChange={(e) => setSvcPriceMin(e.target.value)}
                      placeholder="Min price (₦)"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                    />
                    <input
                      type="number"
                      required
                      min={0}
                      value={svcPriceMax}
                      onChange={(e) => setSvcPriceMax(e.target.value)}
                      placeholder="Max price (₦)"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                    />
                    <input
                      type="number"
                      required
                      min={15}
                      value={svcDuration}
                      onChange={(e) => setSvcDuration(e.target.value)}
                      placeholder="Duration (minutes)"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={svcImage}
                        onChange={(e) => setSvcImage(e.target.value)}
                        placeholder="Photo URL or upload"
                        className="flex-1 h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-xs"
                      />
                      <label className="h-11 px-3 rounded-xl border border-[#E8E0DC] bg-white hover:bg-[#FAF7F5] inline-flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFile(e, setSvcImage)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    required
                    value={svcDesc}
                    onChange={(e) => setSvcDesc(e.target.value)}
                    placeholder="Describe what's included in this service..."
                    className="w-full p-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                  />

                  <div className="flex items-center justify-between gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#231714]">
                      <input
                        type="checkbox"
                        checked={svcFeatured}
                        onChange={(e) => setSvcFeatured(e.target.checked)}
                      />
                      Feature on Home Dashboard
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {editingServiceId ? 'Update Service' : 'Save New Service'}
                    </button>
                  </div>
                </form>

                {/* Live Service Card Preview */}
                <div className="xl:col-span-4 border border-[#E8E0DC] rounded-2xl bg-white overflow-hidden">
                  <p className="px-4 py-2.5 text-[11px] font-semibold text-[#665550] bg-[#FAF7F5] border-b border-[#E8E0DC]">
                    Live Customer Card Preview
                  </p>
                  <StudioImage
                    src={svcImage || PHOTOS.classicBraid}
                    alt="Service preview"
                    containerClassName="aspect-[4/3] w-full"
                    priceLabel={formatPriceRange(
                      Math.max(0, Number(svcPriceMin) || 0),
                      Math.max(Number(svcPriceMin) || 0, Number(svcPriceMax) || 0),
                    )}
                    subLabel={svcCategory}
                  />
                  <div className="p-4 space-y-1">
                    <p className="font-display text-base font-bold text-[#231714] truncate">
                      {svcName || 'New Service Name'}
                    </p>
                    <p className="text-xs text-[#665550] line-clamp-2">
                      {svcDesc || 'Service details appear here once you type a description.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {services.map((svc) => (
                  <div
                    key={svc.id}
                    className="card-lift flex items-center gap-3.5 p-3.5 border border-[#E8E0DC] rounded-2xl bg-white"
                  >
                    <StudioImage
                      src={svc.imageUrl}
                      alt={svc.name}
                      containerClassName="w-16 h-16 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#231714] truncate">{svc.name}</p>
                      <p className="text-xs text-[#665550] tabular-nums">
                        {formatPriceRange(svc.priceMin, svc.priceMax)} · {svc.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadServiceForEdit(svc)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] text-xs font-semibold text-[#231714]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteService(svc.id)}
                        className="p-1.5 rounded-lg border border-[#E8E0DC] text-[#C53631]"
                        aria-label={`Delete ${svc.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Catalog Manager with Live Preview */}
          {tab === 'catalog' && (
            <section className="space-y-8">
              <div className="grid xl:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleProductSubmit}
                  className="xl:col-span-8 border border-[#E8E0DC] rounded-2xl bg-white p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-[#231714]">
                      {editingProductId ? 'Edit Catalog Item' : 'Add Hair / Product to Catalog'}
                    </h2>
                    {editingProductId && (
                      <button
                        type="button"
                        onClick={resetProductForm}
                        className="text-xs font-semibold text-[#C53631]"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Product or wig name"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                    />
                    <select
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value as CatalogCategory)}
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                    >
                      {CATALOG_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      required
                      min={0}
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="Price (₦)"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                    />
                    <input
                      type="number"
                      required
                      min={0}
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      placeholder="Stock quantity"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                    />
                    <input
                      type="text"
                      value={prodSize}
                      onChange={(e) => setProdSize(e.target.value)}
                      placeholder="Length or size (e.g. 20 inches)"
                      className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={prodImage}
                        onChange={(e) => setProdImage(e.target.value)}
                        placeholder="Photo URL or upload"
                        className="flex-1 h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-xs"
                      />
                      <label className="h-11 px-3 rounded-xl border border-[#E8E0DC] bg-white hover:bg-[#FAF7F5] inline-flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFile(e, setProdImage)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    required
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Describe hair texture, density, or product benefits..."
                    className="w-full p-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {editingProductId ? 'Update Product' : 'Add to Catalog'}
                    </button>
                  </div>
                </form>

                {/* Live Product Card Preview */}
                <div className="xl:col-span-4 border border-[#E8E0DC] rounded-2xl bg-white overflow-hidden">
                  <p className="px-4 py-2.5 text-[11px] font-semibold text-[#665550] bg-[#FAF7F5] border-b border-[#E8E0DC]">
                    Live Catalog Preview
                  </p>
                  <StudioImage
                    src={prodImage || PHOTOS.longWavyHair}
                    alt="Catalog preview"
                    containerClassName="aspect-[4/3] w-full"
                    priceLabel={formatNaira(Math.max(0, Number(prodPrice) || 0))}
                    subLabel={prodSize || 'Standard'}
                  />
                  <div className="p-4 space-y-1">
                    <p className="font-display text-base font-bold text-[#231714] truncate">
                      {prodName || 'New Hair / Product'}
                    </p>
                    <p className="text-xs text-[#665550] tabular-nums">
                      {prodCategory} · {prodStock || 0} in stock
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {catalog.map((item) => (
                  <div
                    key={item.id}
                    className="card-lift flex items-center gap-3.5 p-3.5 border border-[#E8E0DC] rounded-2xl bg-white"
                  >
                    <StudioImage
                      src={item.imageUrl}
                      alt={item.name}
                      containerClassName="w-16 h-16 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#231714] truncate">{item.name}</p>
                      <p className="text-xs text-[#665550] tabular-nums">
                        {formatNaira(item.price)} · {item.stock} in stock
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadProductForEdit(item)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] text-xs font-semibold text-[#231714]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteCatalogProduct(item.id)}
                        className="p-1.5 rounded-lg border border-[#E8E0DC] text-[#C53631]"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Stylists & Barbers Team */}
          {tab === 'stylists' && (
            <section className="space-y-8">
              <form
                onSubmit={handleStylistSubmit}
                className="border border-[#E8E0DC] rounded-2xl bg-white p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#231714]">
                    {editingStylistId ? 'Edit Stylist / Barber' : 'Add New Stylist or Barber'}
                  </h2>
                  {editingStylistId && (
                    <button
                      type="button"
                      onClick={resetStylistForm}
                      className="text-xs font-semibold text-[#C53631]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <input
                    type="text"
                    required
                    value={styName}
                    onChange={(e) => setStyName(e.target.value)}
                    placeholder="Full name"
                    className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={styTitle}
                    onChange={(e) => setStyTitle(e.target.value)}
                    placeholder="Role / Title (e.g. Master Barber)"
                    className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={styYears}
                    onChange={(e) => setStyYears(e.target.value)}
                    placeholder="Years of experience"
                    className="h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm tabular-nums"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={styImage}
                      onChange={(e) => setStyImage(e.target.value)}
                      placeholder="Portrait URL or upload"
                      className="flex-1 h-11 px-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-xs"
                    />
                    <label className="h-11 px-3 rounded-xl border border-[#E8E0DC] bg-white hover:bg-[#FAF7F5] inline-flex items-center gap-1 text-xs font-semibold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5 text-[#E04843]" aria-hidden="true" />
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleImageFile(e, setStyImage)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#231714]">Specialties</p>
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_CATEGORIES.map((cat) => {
                      const active = stySpecialties.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleSpecialty(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#231714] border-[#231714] text-white'
                              : 'bg-[#FAF7F5] border-[#E8E0DC] text-[#665550]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={styBio}
                  onChange={(e) => setStyBio(e.target.value)}
                  placeholder="Short bio highlighting signature techniques..."
                  className="w-full p-3.5 rounded-xl border border-[#E8E0DC] bg-[#FAF7F5] text-sm"
                />

                <div className="flex items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#231714]">
                    <input
                      type="checkbox"
                      checked={styRecommended}
                      onChange={(e) => setStyRecommended(e.target.checked)}
                    />
                    Recommend automatically during booking
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#E04843] hover:bg-[#C53631] text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {editingStylistId ? 'Update Profile' : 'Add to Team'}
                  </button>
                </div>
              </form>

              <div className="grid sm:grid-cols-2 gap-4">
                {stylists.map((st) => (
                  <div
                    key={st.id}
                    className="card-lift flex items-center gap-3.5 p-3.5 border border-[#E8E0DC] rounded-2xl bg-white"
                  >
                    <StudioImage
                      src={st.imageUrl}
                      alt={st.name}
                      containerClassName="w-16 h-16 rounded-xl shrink-0"
                      className="object-top"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#231714] truncate">{st.name}</p>
                      <p className="text-xs text-[#665550] truncate">
                        {st.title} · {st.specialties.join(', ')}
                      </p>
                      <p className="text-[11px] text-[#806F69] tabular-nums">
                        {st.experienceYears} yrs · {st.rating.toFixed(1)} rating
                        {st.recommended ? ' · Recommended' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadStylistForEdit(st)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E8E0DC] text-xs font-semibold text-[#231714] shrink-0"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Inquiries & Reviews */}
          {tab === 'inquiries' && (
            <section className="space-y-8">
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#231714]">
                  Customer Inquiries
                </h2>
                {inquiries.length === 0 ? (
                  <p className="text-sm text-[#665550]">No customer inquiries yet.</p>
                ) : (
                  <div className="space-y-4">
                    {inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="border border-[#E8E0DC] rounded-2xl bg-white p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-sm text-[#231714]">
                              {inq.subject} — {inq.name}
                            </p>
                            <p className="text-xs text-[#665550]">{inq.contact}</p>
                          </div>
                          <span
                            className={`text-xs font-semibold capitalize ${
                              inq.status === 'resolved' ? 'text-[#0F766E]' : 'text-[#B45309]'
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <p className="text-sm text-[#4A3B36]">{inq.message}</p>
                        {inq.status === 'open' ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={replyDrafts[inq.id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))
                              }
                              placeholder="Type resolution note or reply..."
                              className="flex-1 h-10 px-3 rounded-xl border border-[#E8E0DC] text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                adminResolveInquiry(
                                  inq.id,
                                  replyDrafts[inq.id] || 'Resolved by studio team.',
                                )
                              }
                              className="h-10 px-4 rounded-xl bg-[#231714] text-white text-xs font-semibold shrink-0"
                            >
                              Mark Resolved
                            </button>
                          </div>
                        ) : (
                          inq.adminReply && (
                            <p className="text-xs text-[#0F766E]">Reply: {inq.adminReply}</p>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4 pt-6 border-t border-[#E8E0DC]">
                <h2 className="font-display text-2xl font-bold text-[#231714]">
                  Client Reviews ({reviews.length})
                </h2>
                <div className="divide-y divide-[#E8E0DC] border border-[#E8E0DC] rounded-2xl bg-white">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="p-4 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-[#231714]">
                          {rev.userName} · {rev.serviceName} · {rev.rating}/5
                        </p>
                        <p className="text-sm text-[#4A3B36] mt-1">{rev.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => adminDeleteReview(rev.id)}
                        className="p-1.5 rounded-lg border border-[#E8E0DC] text-[#C53631] shrink-0"
                        aria-label="Remove review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Users, Activity Logs & Transaction Receipts Database */}
          {tab === 'database' && <AdminDatabasePanel />}
        </main>
      </div>
    </div>
  );
}
