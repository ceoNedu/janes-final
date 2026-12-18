import { useState } from 'react';
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { PageId } from '../types';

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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E8E0DC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-bold tracking-tight text-[#231714] whitespace-nowrap shrink-0"
        >
          Jane&apos;s World
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#665550]"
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
                    ? 'text-[#231714] font-semibold'
                    : 'hover:text-[#231714]'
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

        {/* Zone 3: Single primary action cluster (Logout visible only when logged in) */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('payments')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
              activePage === 'payments'
                ? 'text-[#C53631] font-semibold'
                : 'text-[#665550] hover:text-[#231714]'
            }`}
          >
            Payments
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#231714] text-white hover:bg-[#3A2A25] transition-colors whitespace-nowrap shrink-0"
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
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#665550] hover:text-[#C53631] transition-colors whitespace-nowrap shrink-0"
              aria-label="Log out"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Logout
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E8E0DC] text-[#231714]"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E8E0DC] bg-white px-4 py-4 space-y-1">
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
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activePage === link.id
                  ? 'bg-[#FDF0EF] text-[#C53631] font-semibold'
                  : 'text-[#231714] hover:bg-[#FAF7F5]'
              }`}
            >
              {link.label}
            </button>
          ))}
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#C53631] hover:bg-[#FDF0EF] flex items-center gap-2 mt-2 border-t border-[#E8E0DC] pt-3"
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
