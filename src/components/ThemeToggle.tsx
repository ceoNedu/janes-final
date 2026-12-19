import { useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../store/ThemeContext';

const OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

interface ThemeToggleProps {
  variant?: 'compact' | 'segmented' | 'dark-surface';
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
        aria-label="Color theme"
        className={`inline-flex items-center p-1 rounded-xl gap-0.5 border ${
          onDark
            ? 'bg-white/10 border-white/15'
            : 'bg-[#F3ECE6] border-[#E8E0DC] dark:bg-[#261D1A] dark:border-[#3A2D28]'
        } ${className}`}
      >
        {OPTIONS.map(({ id, label, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMode(id)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? onDark
                    ? 'bg-white text-[#231714] shadow-sm'
                    : 'bg-white text-[#231714] shadow-sm dark:bg-[#140F0D] dark:text-[#F5EFEA]'
                  : onDark
                    ? 'text-white/75 hover:text-white'
                    : 'text-[#665550] hover:text-[#231714] dark:text-[#B8A9A1] dark:hover:text-[#F5EFEA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = mode === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
  const activeLabel =
    mode === 'system' ? 'Theme: System' : mode === 'dark' ? 'Theme: Dark' : 'Theme: Light';

  return (
    <div ref={menuRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${activeLabel}. Change color theme`}
        title={activeLabel}
        className="w-10 h-10 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#221A17] text-[#231714] dark:text-[#F5EFEA] hover:bg-[#FAF7F5] dark:hover:bg-[#2C221E] flex items-center justify-center transition-colors"
      >
        <ActiveIcon className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose color theme"
          className="absolute right-0 mt-2 w-40 rounded-xl border border-[#E8E0DC] dark:border-[#3A2D28] bg-white dark:bg-[#1E1715] shadow-lg p-1.5 z-50"
        >
          {OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = mode === id;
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
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#FDF0EF] text-[#C53631] dark:bg-[#E04843]/20 dark:text-[#F89C98]'
                    : 'text-[#4A3B36] hover:bg-[#FAF7F5] dark:text-[#D7CBC4] dark:hover:bg-[#2A211E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
