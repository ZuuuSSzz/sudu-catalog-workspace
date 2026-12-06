import { useEffect, useState } from "react";
import { Loader2, Minus, Plus, ShoppingCart, X } from "lucide-react";
import type { Product } from "../types";
import { formatMoney, formatStock } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { ProductVisual } from "./ProductVisual";

interface ProductInspectorProps {
  product: Product;
  onClose: () => void;
  onAdd: (product: Product, quantity: number) => void;
  adding: boolean;
}

export function ProductInspector({ product, onClose, onAdd, adding }: ProductInspectorProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product.id]);

  const lineTotal = product.price === null ? null : product.price * quantity;

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200/70 px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-teal-600">
            Selected product
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{product.name}</p>
          <p className="mt-0.5 font-mono text-[10px] text-slate-400">
            {product.id} · {product.code.trim()}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close product inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <ProductVisual product={product} className="h-36" />
        <div className="space-y-4 p-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {product.category}
            </p>
            <h3 className="mt-1 text-base font-semibold leading-5 text-slate-900">{product.name}</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant={product.stock === 0 ? "danger" : product.stock === null ? "secondary" : "success"}>
                {formatStock(product.stock)}
              </Badge>
              <Badge variant="outline">{product.uom}</Badge>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Unit price</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">
              {formatMoney(product.price, product.currency)}
            </p>
            <p className="text-[10px] text-slate-500">per {product.uom}</p>
          </div>

          {product.description && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Description</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{product.description}</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600">Quantity</span>
            <div className="flex items-center rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                className="flex h-8 w-8 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-rose-600"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="flex w-9 justify-center text-xs font-semibold text-slate-900">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((value) => value + 1)}
                className="flex h-8 w-8 items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-teal-700"
                aria-label="Increase quantity"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200/70 bg-white p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-slate-500">Line total</span>
          <span className="font-semibold text-slate-900">
            {lineTotal !== null ? formatMoney(lineTotal, product.currency) : "Price on request"}
          </span>
        </div>
        <Button
          className="w-full bg-teal-600 hover:bg-teal-700"
          onClick={() => onAdd(product, quantity)}
          disabled={adding}
        >
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
          Add {quantity} to shortlist
        </Button>
      </div>
    </div>
  );
}
