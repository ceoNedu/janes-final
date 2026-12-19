import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { useApp } from '../store/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isError = toast.tone === 'error';
        const isInfo = toast.tone === 'info';
        return (
          <div
            key={toast.id}
            role="status"
            className={`toast-enter flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${
              isError
                ? 'bg-[#231714] border-[#E04843]/50 text-white'
                : isInfo
                  ? 'bg-white dark:bg-[#231B18] border-[#E8E0DC] dark:border-[#3A2D28] text-[#231714] dark:text-[#F5EFEA]'
                  : 'bg-[#231714] dark:bg-[#2A201D] border-[#231714] dark:border-[#3E312C] text-white'
            }`}
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
            ) : isInfo ? (
              <Info className="w-4 h-4 text-[#E04843] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-current/70 hover:text-current transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
