import { ArrowLeft, Info, Loader2, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import type { ShortlistItem } from "../types";
import { formatMoney } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ProductVisual } from "./ProductVisual";

interface ShortlistViewProps {
  items: ShortlistItem[];
  onDetails: (item: ShortlistItem) => void;
  onClear: () => void;
  onBrowse: () => void;
  onAdjust: (productId: string, delta: number) => void;
  adjustingId: string | null;
  error?: string | null;
}

export function ShortlistView({
  items,
  onDetails,
  onClear,
  onBrowse,
  onAdjust,
  adjustingId,
  error,
}: ShortlistViewProps) {
  const total = items.reduce(
    (sum, item) => sum + (item.price !== null ? item.price * item.quantity : 0),
    0
  );
  const units = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200/70 bg-white/70 px-4 py-5 backdrop-blur-xl lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">Shortlist</h1>
              <Badge variant="secondary">{items.length} lines</Badge>
              <Badge variant="outline">{units} units</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Quantities are merged by the agent reducer whenever the same id is added again.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onBrowse}>
            <ArrowLeft className="h-3.5 w-3.5" /> Browse catalog
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        {!items.length ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
            <ShoppingCart className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">Your shortlist is empty</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
              Ask the assistant to add a product, or browse the catalog and start a conversation from a card.
            </p>
            <Button className="mt-4 bg-teal-600 hover:bg-teal-700" size="sm" onClick={onBrowse}>
              Browse catalog
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const line = item.price !== null ? item.price * item.quantity : null;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-card sm:flex-row sm:items-center"
                >
                  <ProductVisual product={item} className="h-20 w-full shrink-0 sm:w-28" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {item.id} · {item.code} · {item.category}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() => onAdjust(item.id, -1)}
                          disabled={adjustingId === item.id}
                          className="flex h-7 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-50 hover:text-rose-600 disabled:opacity-40"
                          aria-label={`Decrease ${item.name}`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="flex w-7 items-center justify-center text-[11px] font-semibold text-slate-800">
                          {adjustingId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                          ) : (
                            item.quantity
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjust(item.id, 1)}
                          disabled={adjustingId === item.id}
                          className="flex h-7 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-50 hover:text-teal-700 disabled:opacity-40"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span>{formatMoney(item.price, item.currency)} per {item.uom}</span>
                      <span className="font-semibold text-slate-800">
                        {line !== null ? formatMoney(line) : "Price on request"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDetails(item)}
                      className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-teal-300 hover:text-teal-700"
                      aria-label={`Details for ${item.name}`}
                    >
                      <Info className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-4 text-white">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Shortlist total
                </p>
                <p className="mt-0.5 text-xl font-semibold">{formatMoney(total)}</p>
              </div>
              <button
                type="button"
                onClick={onClear}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear shortlist
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
