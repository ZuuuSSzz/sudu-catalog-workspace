import { Check, Info, Package } from "lucide-react";
import type { Product } from "../types";
import { cn, formatMoney, formatStock } from "../lib/utils";
import { Badge } from "./ui/badge";

interface ProductCardProps {
  product: Product;
  selected?: boolean;
  compact?: boolean;
  onSelect?: () => void;
  onDetails?: () => void;
}

export function ProductCard({ product, selected, compact, onSelect, onDetails }: ProductCardProps) {
  const stockVariant =
    product.stock === 0 ? "danger" : product.stock === null ? "secondary" : "success";

  return (
    <div
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect}
      onKeyDown={
        onSelect
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") onSelect();
            }
          : undefined
      }
      className={cn(
        "group relative flex w-full flex-col rounded-2xl border bg-white p-4 text-left transition",
        selected
          ? "border-teal-400 ring-2 ring-teal-100"
          : "border-slate-200/90 hover:border-teal-300 hover:shadow-card",
        onSelect && "cursor-pointer hover:-translate-y-0.5",
        compact && "p-3.5"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              selected ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-500"
            )}
          >
            {selected ? <Check className="h-4 w-4" /> : <Package className="h-4 w-4" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {product.id} · {product.code}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onDetails && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDetails();
              }}
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label={`View details for ${product.name}`}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          )}
          {(selected || onSelect) && (
            <span className="rounded-full border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500 group-hover:border-teal-200 group-hover:text-teal-700">
              {selected ? "SELECTED" : "PICK"}
            </span>
          )}
        </div>
      </div>

      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{product.category}</Badge>
          <Badge variant={stockVariant}>{formatStock(product.stock)}</Badge>
        </div>
      )}

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-base font-semibold tracking-tight text-slate-900">
            {formatMoney(product.price, product.currency)}
          </p>
          <p className="text-[11px] text-slate-400">per {product.uom}</p>
        </div>
        {compact && <Badge variant={stockVariant}>{formatStock(product.stock)}</Badge>}
      </div>
    </div>
  );
}
