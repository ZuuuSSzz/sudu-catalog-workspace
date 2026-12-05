import { Info, Loader2, Plus } from "lucide-react";
import type { Product } from "../types";
import { cn, formatMoney, formatStock } from "../lib/utils";
import { Badge } from "./ui/badge";
import { ProductVisual } from "./ProductVisual";

interface CatalogCardProps {
  product: Product;
  selected?: boolean;
  onDetails: () => void;
  onAdd?: () => void;
  adding?: boolean;
}

export function CatalogCard({ product, selected, onDetails, onAdd, adding }: CatalogCardProps) {
  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg",
        selected ? "border-teal-400 ring-2 ring-teal-100" : "border-slate-200/90"
      )}
    >
      <button type="button" className="block text-left" onClick={onDetails} aria-label={`View ${product.name}`}>
        <ProductVisual product={product} className="m-2 h-[128px]" />
      </button>
      <div className="flex flex-1 flex-col px-3.5 pb-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold leading-5 text-slate-900">{product.name}</p>
            <p className="mt-0.5 truncate text-[10px] text-slate-400">
              {product.id} · {product.category}
            </p>
          </div>
          <button
            type="button"
            onClick={onDetails}
            className="rounded-lg p-1 text-slate-300 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={`Details for ${product.name}`}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          <Badge variant={product.stock === 0 ? "danger" : product.stock === null ? "secondary" : "success"}>
            {formatStock(product.stock)}
          </Badge>
        </div>
        <div className="mt-auto flex items-end justify-between pt-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{formatMoney(product.price, product.currency)}</p>
            <p className="text-[10px] text-slate-400">per {product.uom}</p>
          </div>
          <div className="flex items-center gap-1.5">
            {onAdd && (
              <button
                type="button"
                onClick={onAdd}
                disabled={adding}
                className="flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60"
                aria-label={`Add ${product.name} to shortlist`}
              >
                {adding ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
                Add
              </button>
            )}
            <button
              type="button"
              onClick={onDetails}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 opacity-0 transition group-hover:opacity-100 hover:border-teal-300 hover:text-teal-700"
            >
              Details
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
