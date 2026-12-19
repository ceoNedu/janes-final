/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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
import { ServicesView } from './components/ServicesView';
import { ToastContainer } from './components/ToastContainer';
import { AppProvider, useApp } from './store/AppContext';
import { ThemeProvider } from './store/ThemeContext';

function StudioShell() {
  const { currentUser, activePage } = useApp();

  // Mandatory login gate: new users must log in before accessing any segment.
  if (!currentUser) {
    return (
      <>
        <AuthGate />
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
