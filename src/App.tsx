/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState } from 'react';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { PublicShowcase } from './components/PublicShowcase';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './store/AppContext';
import { ThemeProvider } from './store/ThemeContext';

const AuthGate = lazy(() =>
  import('./components/AuthGate').then((m) => ({ default: m.AuthGate })),
);
const HomeDashboard = lazy(() =>
  import('./components/HomeDashboard').then((m) => ({ default: m.HomeDashboard })),
);
const ServicesView = lazy(() =>
  import('./components/ServicesView').then((m) => ({ default: m.ServicesView })),
);
const CatalogView = lazy(() =>
  import('./components/CatalogView').then((m) => ({ default: m.CatalogView })),
);
const BookingView = lazy(() =>
  import('./components/BookingView').then((m) => ({ default: m.BookingView })),
);
const AppointmentsView = lazy(() =>
  import('./components/AppointmentsView').then((m) => ({ default: m.AppointmentsView })),
);
const PaymentsRefundsView = lazy(() =>
  import('./components/PaymentsRefundsView').then((m) => ({ default: m.PaymentsRefundsView })),
);
const AccountReferralsView = lazy(() =>
  import('./components/AccountReferralsView').then((m) => ({ default: m.AccountReferralsView })),
);
const ContactPoliciesView = lazy(() =>
  import('./components/ContactPoliciesView').then((m) => ({ default: m.ContactPoliciesView })),
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
);

function ViewFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center px-4 py-12">
      <div
        className="w-7 h-7 rounded-full border-2 border-[#E8E0DC] dark:border-[#3A2D28] border-t-[#E04843] animate-spin"
        aria-label="Loading page"
      />
    </div>
  );
}

function shouldOpenAuthImmediately(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return (
    params.get('portal')?.toLowerCase() === 'admin' ||
    hash === '#admin' ||
    path.endsWith('/admin') ||
    Boolean(params.get('verify_email')) ||
    Boolean(params.get('ref'))
  );
}

function StudioShell() {
  const { currentUser, activePage, pendingVerification } = useApp();
  const [showAuth, setShowAuth] = useState<boolean>(shouldOpenAuthImmediately);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  // Show public salon showcase to guests; open sign-in gate for auth actions, admin URL, or email verification.
  if (!currentUser) {
    if (showAuth || pendingVerification) {
      return (
        <>
          <Suspense fallback={<ViewFallback />}>
            <AuthGate
              initialMode={authMode}
              onBackToPreview={() => setShowAuth(false)}
            />
          </Suspense>
          <ToastContainer />
        </>
      );
    }
    return (
      <>
        <PublicShowcase
          onOpenAuth={(mode = 'login') => {
            setAuthMode(mode);
            setShowAuth(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#140F0D] text-[#231714] dark:text-[#F5EFEA] transition-colors duration-200">
      <Navbar />
      <EmailVerificationBanner />
      <main className="flex-1">
        <Suspense fallback={<ViewFallback />}>
          {activePage === 'home' && <HomeDashboard />}
          {activePage === 'services' && <ServicesView />}
          {activePage === 'catalog' && <CatalogView />}
          {activePage === 'book' && <BookingView />}
          {activePage === 'appointments' && <AppointmentsView />}
          {activePage === 'payments' && <PaymentsRefundsView />}
          {activePage === 'account' && <AccountReferralsView />}
          {activePage === 'contact' && <ContactPoliciesView />}
          {activePage === 'admin' && <AdminDashboard />}
        </Suspense>
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <StudioShell />
      </AppProvider>
    </ThemeProvider>
  );
}
