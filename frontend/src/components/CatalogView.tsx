import { useEffect, useMemo, useState } from "react";
import { PackageSearch, Search, SlidersHorizontal, X } from "lucide-react";
import type { Product } from "../types";
import { cn } from "../lib/utils";
import { Badge } from "./ui/badge";
import { CatalogCard } from "./CatalogCard";
import { ProductInspector } from "./ProductInspector";
import { getCategoryMeta } from "./ProductVisual";

export interface CatalogFocus {
  ids: string[];
  query: string;
}

function categoryMatchesQuery(category: string, query: string) {
  const q = query.toLowerCase();
  const terms = category
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((term) => term.length > 3);
  return terms.some((term) => q.includes(term.replace(/s$/, "")));
}

interface CatalogViewProps {
  products: Product[];
  loading: boolean;
  focus: CatalogFocus | null;
  selected: Product | null;
  onDetails: (product: Product) => void;
  onAdd?: (product: Product) => void;
  addingId?: string | null;
  inspectorProduct: Product | null;
  inspectorOpen: boolean;
  onInspectorClose: () => void;
  onInspectorAdd: (product: Product, quantity: number) => void;
  onClearFocus: () => void;
}

export function CatalogView({
  products,
  loading,
  focus,
  selected,
  onDetails,
  onAdd,
  addingId,
  inspectorProduct,
  inspectorOpen,
  onInspectorClose,
  onInspectorAdd,
  onClearFocus,
}: CatalogViewProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [categoryGroup, setCategoryGroup] = useState<string[]>([]);
  const [sort, setSort] = useState("relevance");
  const [inStock, setInStock] = useState(false);

  // An agent result set is a different mode from browsing a category.
  // Never let an old category filter hide the products the agent just found.
  useEffect(() => {
    if (focus) {
      setCategory("All");
      setCategoryGroup([]);
    }
  }, [focus]);

  function chooseCategory(next: string) {
    if (focus) onClearFocus();
    setCategoryGroup([]);
    setCategory(next);
  }

  function chooseCategories(next: string[]) {
    if (focus) onClearFocus();
    setCategory("All");
    setCategoryGroup(next);
  }

  function toggleCategory(item: string) {
    if (focus) onClearFocus();
    const current = new Set(
      categoryGroup.length ? categoryGroup : category !== "All" ? [category] : []
    );
    if (current.has(item)) current.delete(item);
    else current.add(item);
    setCategory("All");
    setCategoryGroup(Array.from(current));
  }

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.category))).sort()],
    [products]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  const focusCategories = useMemo(() => {
    if (!focus) return [];
    const represented = new Set(
      products.filter((product) => focus.ids.includes(product.id)).map((product) => product.category)
    );
    const mentioned = categories.filter(
      (item) => item !== "All" && represented.has(item) && categoryMatchesQuery(item, focus.query)
    );
    return mentioned.length ? mentioned : Array.from(represented).sort();
  }, [categories, focus, products]);

  const rows = useMemo(() => {
    let result = focus ? products.filter((p) => focus.ids.includes(p.id)) : [...products];
    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter((p) =>
        `${p.name} ${p.code} ${p.category} ${p.id}`.toLowerCase().includes(q)
      );
    }
    if (category !== "All" || categoryGroup.length) {
      const activeCategories = categoryGroup.length ? categoryGroup : [category];
      result = result.filter((p) => activeCategories.includes(p.category));
    }
    if (inStock) result = result.filter((p) => p.stock !== null && p.stock > 0);
    if (focus) {
      const order = new Map(focus.ids.map((id, index) => [id, index]));
      result.sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
    } else if (sort === "price-asc") {
      result.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sort === "price-desc") {
      result.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    } else if (sort === "name") {
      result.sort((a, b) => a.name.localeCompare(b.name));
    }
    return result;
  }, [products, focus, query, category, categoryGroup, inStock, sort]);

  function changeQuery(value: string) {
    setQuery(value);
    if (focus) onClearFocus();
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200/70 bg-white/70 px-4 py-5 backdrop-blur-xl lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">Product catalog</h1>
              <Badge variant="secondary">{products.length || 63} products</Badge>
              <Badge variant="outline">{categories.length - 1} categories</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Pick one or more categories, or ask the assistant to find a product.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(event) => setInStock(event.target.checked)}
                className="h-3.5 w-3.5 accent-teal-600"
              />
              In stock
            </label>
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white pl-7 pr-2 text-xs font-medium text-slate-600 outline-none focus:border-teal-300"
              >
                <option value="relevance">Catalog order</option>
                <option value="price-asc">Price: low first</option>
                <option value="price-desc">Price: high first</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              placeholder="Filter by name, SKU, or category…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-300 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div className={cn("h-full min-h-0 overflow-y-auto px-4 py-5 lg:px-8", inspectorOpen && "xl:pr-[388px]")}>
        {!focus && !loading && products.length > 0 && (
          <section className="mb-6">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-slate-900">
                  Browse by category
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Start with a section, or filter the whole catalog below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => chooseCategory("All")}
                className="text-[11px] font-semibold text-teal-700 hover:text-teal-800"
              >
                View all {products.length}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
              {categories
                .filter((item) => item !== "All")
                .map((item) => {
                  const meta = getCategoryMeta(item);
                  const Icon = meta.icon;
                  const active = category === item || categoryGroup.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleCategory(item)}
                      className={cn(
                        "group relative overflow-hidden rounded-2xl bg-gradient-to-br p-3.5 text-left text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
                        meta.gradient,
                        active && "ring-2 ring-slate-900 ring-offset-2"
                      )}
                    >
                      <Icon className="absolute -bottom-2 -right-2 h-16 w-16 opacity-20" strokeWidth={1.4} />
                      <p className="relative text-[9px] font-semibold uppercase tracking-[0.14em] text-white/75">
                        {item}
                      </p>
                      <p className="relative mt-3 text-xs font-semibold">
                        {categoryCounts.get(item) ?? 0} products
                      </p>
                    </button>
                  );
                })}
            </div>
          </section>
        )}

        {focus && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3">
            <p className="text-xs text-teal-800">
              <span className="font-semibold">Suggested results</span> · {focus.ids.length} matches for{" "}
              <span className="font-medium">“{focus.query}”</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {focusCategories.length > 1 && (
                <button
                  type="button"
                  onClick={() => chooseCategories(focusCategories)}
                  className="rounded-full border border-teal-300 bg-teal-600 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-teal-700"
                >
                  Browse {focusCategories.length === 2 ? "both" : "all"} ({focusCategories.reduce((sum, item) => sum + (categoryCounts.get(item) ?? 0), 0)})
                </button>
              )}
              {focusCategories.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => chooseCategory(item)}
                  className="rounded-full border border-teal-200 bg-white/70 px-2.5 py-1 text-[10px] font-semibold text-teal-800 transition hover:bg-white"
                >
                  All {item} ({categoryCounts.get(item) ?? 0})
                </button>
              ))}
              <button
                type="button"
                onClick={onClearFocus}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100"
              >
                <X className="h-3 w-3" /> Back to full catalog
              </button>
            </div>
          </div>
        )}

        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-800">{rows.length}</span> of {products.length}
          </p>
          {(query || category !== "All" || categoryGroup.length > 0 || inStock) && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("All");
                setCategoryGroup([]);
                setInStock(false);
              }}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-700"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : rows.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map((product) => (
              <CatalogCard
                key={product.id}
                product={product}
                selected={selected?.id === product.id}
                onDetails={() => onDetails(product)}
                onAdd={onAdd ? () => onAdd(product) : undefined}
                adding={addingId === product.id}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
            <PackageSearch className="h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">No products match those filters</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
              Clear the filters, or ask the agent in the chat panel to search by a trade term.
            </p>
          </div>
        )}
        </div>

        {inspectorOpen && inspectorProduct && (
          <>
            <button
              type="button"
              aria-label="Close product inspector"
              className="absolute inset-0 z-10 bg-slate-950/20 xl:hidden"
              onClick={onInspectorClose}
            />
            <aside className="absolute inset-y-0 right-0 z-20 w-full max-w-[380px] border-l border-slate-200 bg-white shadow-2xl">
              <ProductInspector
                product={inspectorProduct}
                onClose={onInspectorClose}
                onAdd={onInspectorAdd}
                adding={addingId === inspectorProduct.id}
              />
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
