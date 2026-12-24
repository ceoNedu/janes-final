import { STUDIO_CONTACT } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

export function Footer() {
  const { navigate, isAdmin } = useApp();

  return (
    <footer className="bg-[#231714] dark:bg-[#0D0908] text-white mt-20 border-t border-transparent dark:border-[#2C221E]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <div className="inline-flex items-center gap-3">
            <BrandMark size="md" />
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              Jane&apos;s World
            </span>
          </div>
          <p className="text-sm text-white/75 leading-relaxed max-w-xs">
            Unisex hair salon offering wig installations, knotless braids,
            natural hair maintenance, and sharp haircuts for men and children.
          </p>
          <div className="pt-2 space-y-2">
            <p className="text-xs font-semibold tracking-wider text-white/60">Appearance</p>
            <ThemeToggle variant="dark-surface" />
          </div>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold tracking-wider text-white/60">Explore</h3>
          <ul className="space-y-2.5 text-sm text-white/85">
            <li>
              <button type="button" onClick={() => navigate('home')} className="hover:text-white">
                Home
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('services')} className="hover:text-white">
                Services
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('catalog')} className="hover:text-white">
                Catalog
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('book')} className="hover:text-white">
                Book Appointment
              </button>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold tracking-wider text-white/60">Client Care</h3>
          <ul className="space-y-2.5 text-sm text-white/85">
            <li>
              <button
                type="button"
                onClick={() => navigate('appointments')}
                className="hover:text-white"
              >
                My Appointments
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('payments')}
                className="hover:text-white"
              >
                Payments &amp; 5% Refund
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('account')}
                className="hover:text-white"
              >
                Invite &amp; Referral Code
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="hover:text-white"
              >
                Contact &amp; Policies
              </button>
            </li>
            {isAdmin && (
              <li>
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="text-[#F89C98] hover:text-white"
                >
                  Admin Console
                </button>
              </li>
            )}
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold tracking-wider text-white/60">Visit Studio</h3>
          <div className="space-y-2 text-sm text-white/80 leading-relaxed">
            <p>{STUDIO_CONTACT.address}</p>
            <p>{STUDIO_CONTACT.hours}</p>
            <p className="tabular-nums">{STUDIO_CONTACT.phone}</p>
            <p>{STUDIO_CONTACT.email}</p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <p>© {new Date().getFullYear()} Jane&apos;s World Unisex Hair Salon.</p>
          <p>60% upfront deposit · 5% refund processing fee</p>
        </div>
      </div>
    </footer>
  );
}
