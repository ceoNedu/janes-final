import { useState } from 'react';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { PageId } from '../types';
import { ThemeToggle } from './ThemeToggle';

const PRIMARY_LINKS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'book', label: 'Book' },
  { id: 'appointments', label: 'Appointments' },
];

export function Navbar() {
  const { activePage, navigate, currentUser, isAdmin, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: PageId) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#16100E]/95 backdrop-blur-sm border-b border-[#E8E0DC] dark:border-[#322723] transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 shrink-0 group"
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E04843] via-[#C53631] to-[#231714] text-white flex items-center justify-center shadow-sm ring-1 ring-[#231714]/10 dark:ring-white/15 shrink-0 transition-transform duration-200 group-hover:scale-105"
          >
            <svg viewBox="0 0 36 36" className="w-5 h-5" fill="none">
              <path
                d="M12.5 10v10.2c0 3.2-1.8 5.2-4.6 5.2-1.1 0-2-.3-2.7-.9"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 11l2.7 14 3.3-9.5 3.3 9.5 2.7-14"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#231714] dark:text-[#F5EFEA] whitespace-nowrap">
            Jane&apos;s World
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links (visible on md/tablet & desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium text-[#665550] dark:text-[#B8A9A1]"
        >
          {PRIMARY_LINKS.map((link) => {
            const active = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#231714] dark:text-white font-semibold'
                    : 'hover:text-[#231714] dark:hover:text-white'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#E04843]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme + compact action cluster */}
        <div className="hidden md:flex items-center gap-2.5 lg:gap-3.5 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('payments')}
            className={`inline-flex text-xs lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              activePage === 'payments'
                ? 'text-[#C53631] dark:text-[#F89C98] font-semibold'
                : 'text-[#665550] dark:text-[#B8A9A1] hover:text-[#231714] dark:hover:text-white'
            }`}
          >
            Payments
          </button>

          <ThemeToggle variant="compact" />

          {isAdmin ? (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#231714] dark:bg-[#F5EFEA] text-white dark:text-[#1B120F] hover:bg-[#3A2A25] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('account')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E04843] text-white hover:bg-[#C53631] transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser ? currentUser.name.split(' ')[0] : 'Account'}
            </button>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#665550] dark:text-[#B8A9A1] hover:text-[#C53631] dark:hover:text-[#F89C98] transition-colors whitespace-nowrap shrink-0"
              aria-label="Log out"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          )}
        </div>

        {/* Mobile actions: compact theme picker + menu button */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          <ThemeToggle variant="compact" />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#221A17] text-[#231714] dark:text-[#F5EFEA]"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E8E0DC] dark:border-[#322723] bg-white dark:bg-[#181210] px-4 py-4 space-y-1 max-h-[80vh] overflow-y-auto">
          {[
            ...PRIMARY_LINKS,
            { id: 'payments' as PageId, label: 'Payments & Refunds' },
            { id: 'account' as PageId, label: 'Referrals & Profile' },
            { id: 'contact' as PageId, label: 'Contact & Policies' },
            ...(isAdmin ? [{ id: 'admin' as PageId, label: 'Admin Console' }] : []),
          ].map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className={`w-full text-left px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-medium transition-colors ${
                activePage === link.id
                  ? 'bg-[#FDF0EF] text-[#C53631] dark:bg-[#E04843]/20 dark:text-[#F89C98] font-semibold'
                  : 'text-[#231714] dark:text-[#EDE4DF] hover:bg-[#FAF7F5] dark:hover:bg-[#241B18]'
              }`}
            >
              {link.label}
            </button>
          ))}

          <div className="pt-3 mt-2 border-t border-[#E8E0DC] dark:border-[#322723] px-1 space-y-2">
            <p className="text-xs font-semibold text-[#665550] dark:text-[#B8A9A1] px-2">
              Appearance
            </p>
            <ThemeToggle variant="segmented" className="w-full justify-between [&>button]:flex-1" />
          </div>

          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
              className="w-full text-left px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-medium text-[#C53631] dark:text-[#F89C98] hover:bg-[#FDF0EF] dark:hover:bg-[#E04843]/15 flex items-center gap-2 mt-2 border-t border-[#E8E0DC] dark:border-[#322723] pt-3"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Logout ({currentUser.name})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
