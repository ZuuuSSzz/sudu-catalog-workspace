import { CheckCircle2, ShoppingCart, X } from "lucide-react";

export interface ShortlistToastData {
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ShortlistToastProps extends ShortlistToastData {
  onDismiss: () => void;
}

export function ShortlistToast({
  title,
  detail,
  actionLabel,
  onAction,
  onDismiss,
}: ShortlistToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-slate-700 bg-slate-900 p-3.5 text-white shadow-2xl"
    >
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-400" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">{title}</p>
          <p className="mt-0.5 text-[11px] leading-4 text-slate-300">{detail}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {actionLabel && onAction && (
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={onAction}
            className="flex items-center gap-1.5 rounded-lg bg-teal-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 transition hover:bg-teal-400"
          >
            <ShoppingCart className="h-3 w-3" />
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}
