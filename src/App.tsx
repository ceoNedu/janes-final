/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AccountReferralsView } from './components/AccountReferralsView';
import { AdminDashboard } from './components/AdminDashboard';
import { AppointmentsView } from './components/AppointmentsView';
import { AuthGate } from './components/AuthGate';
import { BookingView } from './components/BookingView';
import { CatalogView } from './components/CatalogView';
import { ContactPoliciesView } from './components/ContactPoliciesView';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
import { Footer } from './components/Footer';
import { HomeDashboard } from './components/HomeDashboard';
import { Navbar } from './components/Navbar';
import { PaymentsRefundsView } from './components/PaymentsRefundsView';
import { PublicShowcase } from './components/PublicShowcase';
import { ServicesView } from './components/ServicesView';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './store/AppContext';
import { ThemeProvider } from './store/ThemeContext';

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
          <AuthGate
            initialMode={authMode}
            onBackToPreview={() => setShowAuth(false)}
          />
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
        {activePage === 'home' && <HomeDashboard />}
        {activePage === 'services' && <ServicesView />}
        {activePage === 'catalog' && <CatalogView />}
        {activePage === 'book' && <BookingView />}
        {activePage === 'appointments' && <AppointmentsView />}
        {activePage === 'payments' && <PaymentsRefundsView />}
        {activePage === 'account' && <AccountReferralsView />}
        {activePage === 'contact' && <ContactPoliciesView />}
        {activePage === 'admin' && <AdminDashboard />}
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
