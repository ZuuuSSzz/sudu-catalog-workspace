import { useEffect, useState } from "react";
import { Check, Copy, Package, X } from "lucide-react";
import type { Product } from "../types";
import { formatMoney, formatStock } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

interface ProductDetailsDialogProps {
  product: Product;
  onClose: () => void;
  onUse?: () => void;
}

export function ProductDetailsDialog({ product, onClose, onUse }: ProductDetailsDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(product.code.trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close details"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Package className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-900">{product.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {product.id} · {product.category}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap gap-2">
            <Badge variant={product.stock === 0 ? "danger" : product.stock === null ? "secondary" : "success"}>
              {formatStock(product.stock)}
            </Badge>
            <Badge variant="outline">{product.uom}</Badge>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Unit price
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {formatMoney(product.price, product.currency)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                SKU
              </p>
              <button
                type="button"
                onClick={copyCode}
                className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-800 hover:text-teal-700"
              >
                <span className="truncate">{product.code}</span>
                {copied ? <Check className="h-3.5 w-3.5 text-teal-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Description
            </p>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              {product.description || "No description recorded for this catalog row."}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          {onUse && (
            <Button
              size="sm"
              className="bg-teal-600 hover:bg-teal-700"
              onClick={() => {
                onUse();
                onClose();
              }}
            >
              Use this product
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
