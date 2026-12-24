import { useEffect, useRef, useState } from 'react';
import { Check, Moon, Sun, SunMoon } from 'lucide-react';
import { ThemeMode, useTheme } from '../store/ThemeContext';

const OPTIONS: { id: ThemeMode; label: string; hint: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', hint: 'Bright & crisp', icon: Sun },
  { id: 'dark', label: 'Dark', hint: 'Easy on the eyes', icon: Moon },
  { id: 'system', label: 'Auto', hint: 'Syncs with device', icon: SunMoon },
];

interface ThemeToggleProps {
  variant?: 'compact' | 'labeled' | 'segmented' | 'dark-surface';
  className?: string;
}

export function ThemeToggle({ variant = 'compact', className = '' }: ThemeToggleProps) {
  const { mode, resolvedTheme, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (variant === 'segmented' || variant === 'dark-surface') {
    const onDark = variant === 'dark-surface';
    return (
      <div
        role="radiogroup"
        aria-label="Appearance theme"
        className={`inline-flex items-center p-1 rounded-xl gap-0.5 border ${
          onDark
            ? 'bg-white/10 border-white/15'
            : 'bg-[#F3ECE6] border-[#E8E0DC] dark:bg-[#261D1A] dark:border-[#3A2D28]'
        } ${className}`}
      >
        {OPTIONS.map(({ id, label, hint, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              title={hint}
              onClick={() => setMode(id)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold transition-all duration-200 whitespace-nowrap shrink-0 ${
                active
                  ? onDark
                    ? 'bg-white text-[#231714] shadow-sm'
                    : 'bg-white text-[#231714] shadow-sm dark:bg-[#140F0D] dark:text-[#F5EFEA]'
                  : onDark
                    ? 'text-white/75 hover:text-white'
                    : 'text-[#665550] hover:text-[#231714] dark:text-[#B8A9A1] dark:hover:text-[#F5EFEA]'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 transition-transform duration-200 ${active ? 'scale-110' : ''}`}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = mode === 'system' ? SunMoon : resolvedTheme === 'dark' ? Moon : Sun;
  const activeShortLabel = mode === 'system' ? 'Auto' : mode === 'dark' ? 'Dark' : 'Light';
  const activeTitle =
    mode === 'system'
      ? `Theme: Auto (${resolvedTheme} — synced with device)`
      : mode === 'dark'
        ? 'Theme: Dark'
        : 'Theme: Light';
  const iconToneClass =
    mode === 'system'
      ? 'text-[#E04843] dark:text-[#F89C98]'
      : resolvedTheme === 'dark'
        ? 'text-[#F5C563]'
        : 'text-[#C26A18]';

  return (
    <div ref={menuRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${activeTitle}. Change color theme`}
        title={activeTitle}
        className={`group rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#221A17] text-[#231714] dark:text-[#F5EFEA] hover:border-[#D7C4BA] dark:hover:border-[#55423B] hover:bg-[#FAF7F5] dark:hover:bg-[#2C221E] flex items-center justify-center transition-all duration-200 shadow-xs ${
          variant === 'labeled' ? 'h-10 px-3 gap-2' : 'w-10 h-10'
        }`}
      >
        <span
          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#FAF7F5] dark:bg-[#2E231F] transition-transform duration-300 group-hover:rotate-12 ${iconToneClass}`}
        >
          <ActiveIcon className="w-4 h-4" aria-hidden="true" />
        </span>
        {variant === 'labeled' && (
          <span className="text-xs font-semibold tracking-tight">{activeShortLabel}</span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose color theme"
          className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1E1715] shadow-xl p-1.5 z-50"
        >
          <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8C7B74] dark:text-[#A3938B]">
            Appearance
          </p>
          {OPTIONS.map(({ id, label, hint, icon: Icon }) => {
            const active = mode === id;
            const itemIconColor =
              id === 'light'
                ? 'text-[#C26A18] dark:text-[#F5B041]'
                : id === 'dark'
                  ? 'text-[#4B5563] dark:text-[#F5C563]'
                  : 'text-[#E04843] dark:text-[#F89C98]';
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setMode(id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                  active
                    ? 'bg-[#FDF0EF] dark:bg-[#E04843]/18'
                    : 'hover:bg-[#FAF7F5] dark:hover:bg-[#2A211E]'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-white dark:bg-[#140F0D] shadow-xs'
                      : 'bg-[#FAF7F5] dark:bg-[#281F1C]'
                  } ${itemIconColor}`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    className={`block text-xs font-semibold ${
                      active
                        ? 'text-[#C53631] dark:text-[#F89C98]'
                        : 'text-[#231714] dark:text-[#F5EFEA]'
                    }`}
                  >
                    {label}
                  </span>
                  <span className="block text-[10px] text-[#806F69] dark:text-[#A3938B] leading-tight">
                    {hint}
                  </span>
                </span>
                {active && (
                  <Check
                    className="w-3.5 h-3.5 text-[#E04843] dark:text-[#F89C98] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
