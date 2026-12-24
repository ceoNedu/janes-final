import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Landmark } from 'lucide-react';
import { STUDIO_BANK } from '../data/seedData';

interface BankDetailsCardProps {
  /** Optional heading shown above the bank details (e.g. transfer amount prompt). */
  heading?: string;
  /** Optional subtle footer note beneath the account name. */
  note?: string;
  className?: string;
}

function copyTextFallback(text: string): boolean {
  try {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', 'true');
    input.style.position = 'fixed';
    input.style.top = '-9999px';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    input.select();
    input.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

export function BankDetailsCard({ heading, note, className = '' }: BankDetailsCardProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    const accountNumber = STUDIO_BANK.accountNumber;
    let succeeded = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(accountNumber);
        succeeded = true;
      } else {
        succeeded = copyTextFallback(accountNumber);
      }
    } catch {
      succeeded = copyTextFallback(accountNumber);
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    if (succeeded) {
      setCopyError(false);
      setCopied(true);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2000);
    } else {
      setCopied(false);
      setCopyError(true);
      timerRef.current = window.setTimeout(() => {
        setCopyError(false);
        timerRef.current = null;
      }, 2500);
    }
  };

  return (
    <div
      className={`relative rounded-2xl border border-[#DCEFE7] dark:border-[#1E4738] bg-gradient-to-br from-[#F4FCF8] via-white to-[#FAF7F5] dark:from-[#12261F] dark:via-[#191514] dark:to-[#1A1412] p-4 sm:p-5 shadow-xs ${className}`}
    >
      {/* Top row: heading + OPay bank badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E3ECE8] dark:border-[#243D33]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#00B875]/15 dark:bg-[#00B875]/20 text-[#008A57] dark:text-[#4CE0A8] shrink-0">
            <Landmark className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#C53631] dark:text-[#F89C98] leading-snug">
              {heading || 'Official deposit transfer account'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B875] text-white text-xs font-bold tracking-wide px-2.5 py-1 shadow-xs shrink-0">
          {STUDIO_BANK.bankName}
        </span>
      </div>

      {/* Account number row + prominent Copy button */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#6B5C56] dark:text-[#A99B93]">
            Account Number
          </p>
          <p
            className="mt-0.5 font-display text-2xl sm:text-[1.7rem] font-bold tracking-[0.09em] text-[#211815] dark:text-[#F5EFEA] tabular-nums select-all"
            aria-label={`Account number ${STUDIO_BANK.accountNumber}`}
          >
            {STUDIO_BANK.accountNumber}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
            copied
              ? 'bg-[#008A57] text-white shadow-sm'
              : 'bg-[#231714] hover:bg-[#3A2924] dark:bg-[#00B875] dark:hover:bg-[#009E64] text-white'
          }`}
          aria-live="polite"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy Number</span>
            </>
          )}
        </button>
      </div>

      {/* Account name */}
      <div className="mt-3.5 pt-3 border-t border-[#EAE3DD]/80 dark:border-[#2C2421] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="text-xs">
          <span className="text-[#6B5C56] dark:text-[#A99B93]">Account Name: </span>
          <span className="font-semibold text-[#211815] dark:text-[#F5EFEA]">
            {STUDIO_BANK.accountName}
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#008A57] dark:text-[#4CE0A8]">
          {STUDIO_BANK.bankName} Transfer
        </span>
      </div>

      {note && (
        <p className="mt-2.5 text-[11px] text-[#665550] dark:text-[#B8A9A1] leading-relaxed">
          {note}
        </p>
      )}

      {/* 2-second confirmation notification */}
      {(copied || copyError) && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg transition-opacity duration-200 ${
            copied
              ? 'bg-[#008A57] text-white'
              : 'bg-[#231714] text-white'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Account number {STUDIO_BANK.accountNumber} copied!</span>
            </>
          ) : (
            <span>Press and hold {STUDIO_BANK.accountNumber} to copy.</span>
          )}
        </div>
      )}
    </div>
  );
}
