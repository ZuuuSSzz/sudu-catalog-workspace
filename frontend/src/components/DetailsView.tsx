import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Minus, PackageSearch, Plus, ShoppingCart } from "lucide-react";
import type { Product } from "../types";
import { formatMoney, formatStock } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ProductVisual } from "./ProductVisual";

interface DetailsViewProps {
  product: Product | null;
  onBrowse: () => void;
  onAdd: (product: Product, quantity: number) => void;
  adding: boolean;
}

export function DetailsView({ product, onBrowse, onAdd, adding }: DetailsViewProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  if (!product) {
    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-slate-200/70 px-4 py-5 lg:px-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            Selection
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Product details</h2>
          <p className="mt-1 text-xs text-slate-500">
            Choose a product from the catalog or ask the assistant.
          </p>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <PackageSearch className="h-7 w-7" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-800">No product selected yet</p>
          <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
            When the assistant selects a product, its full details will appear here.
          </p>
          <Button className="mt-5" variant="outline" size="sm" onClick={onBrowse}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Browse catalog
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 px-4 py-5 lg:px-8">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-600">
            Agent selection
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Product details</h2>
          <p className="mt-1 text-xs text-slate-500">
            This view follows the product currently selected in the conversation.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onBrowse}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Catalog
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-8">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <ProductVisual product={product} className="h-52 lg:h-64" />
            <div className="p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                {product.category}
              </p>
              <h3 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{product.name}</h3>
              <p className="mt-1 font-mono text-xs text-slate-400">
                {product.id} · {product.code.trim()}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant={product.stock === 0 ? "danger" : product.stock === null ? "secondary" : "success"}>
                  {formatStock(product.stock)}
                </Badge>
                <Badge variant="outline">{product.uom}</Badge>
              </div>
              {product.description && (
                <p className="mt-5 text-sm leading-6 text-slate-600">{product.description}</p>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Unit price</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                {formatMoney(product.price, product.currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">per {product.uom}</p>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-600">Quantity</span>
                <div className="flex items-center rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                    className="flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-rose-600"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="flex w-10 justify-center text-sm font-semibold text-slate-900">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => value + 1)}
                    className="flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-teal-700"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <Button
                className="mt-4 w-full bg-teal-600 hover:bg-teal-700"
                onClick={() => onAdd(product, quantity)}
                disabled={adding}
              >
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                Add {quantity} to shortlist
              </Button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Selected by assistant
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-600">
                This product is the current selection in the conversation. The catalog also highlights it.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
