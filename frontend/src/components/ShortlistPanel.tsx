import { ShoppingCart } from "lucide-react";
import type { ShortlistItem } from "../types";
import { formatMoney } from "../lib/utils";

interface ShortlistPanelProps {
  items: ShortlistItem[];
}

export function ShortlistPanel({ items }: ShortlistPanelProps) {
  if (!items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-4 text-center">
        <ShoppingCart className="mx-auto h-5 w-5 text-slate-500" />
        <p className="mt-2 text-xs font-medium text-slate-400">Nothing shortlisted yet</p>
        <p className="mt-1 text-[11px] leading-5 text-slate-500">
          Ask the assistant to add a product and it will appear here.
        </p>
      </div>
    );
  }

  const total = items.reduce(
    (sum, item) => sum + (item.price !== null ? item.price * item.quantity : 0),
    0
  );

  return (
    <div className="space-y-2">
      <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
        {items.map((item) => {
          const line = item.price !== null ? item.price * item.quantity : null;
          return (
            <div
              key={item.id}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-100">{item.name}</p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500">
                    {item.id} · {item.code}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-300">
                  ×{item.quantity}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {formatMoney(item.price, item.currency)} / {item.uom}
                </span>
                <span className="font-semibold text-slate-200">
                  {line !== null ? formatMoney(line) : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Total
        </span>
        <span className="text-sm font-semibold text-teal-300">{formatMoney(total)}</span>
      </div>
    </div>
  );
}
