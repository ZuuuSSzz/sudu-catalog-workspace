import { useEffect, useState } from "react";
import {
  LayoutGrid,
  Moon,
  PackageSearch,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Sun,
} from "lucide-react";
import { cn, readJsonResponse } from "./lib/utils";
import type {
  AddedShortlistItem,
  ChatMessage as ChatMessageType,
  ChatResponse,
  Product,
  ShortlistItem,
} from "./types";
import { Button } from "./components/ui/button";
import { CatalogView } from "./components/CatalogView";
import type { CatalogFocus } from "./components/CatalogView";
import { ShortlistView } from "./components/ShortlistView";
import { ChatPanel } from "./components/ChatPanel";
import { ProductDetailsDialog } from "./components/ProductDetailsDialog";
import { ShortlistToast, type ShortlistToastData } from "./components/ShortlistToast";

const THREAD_KEY = "sudu_thread_id";
const THEME_KEY = "sudu_theme";
type View = "catalog" | "shortlist" | "assistant";
type Theme = "light" | "dark";

function initialTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === "dark" ? "dark" : "light";
}

function newId() {
  return crypto.randomUUID();
}

function initialThreadId() {
  const existing = localStorage.getItem(THREAD_KEY);
  if (existing) return existing;
  const id = newId();
  localStorage.setItem(THREAD_KEY, id);
  return id;
}

function isDesktop() {
  return window.matchMedia("(min-width: 1024px)").matches;
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [selectedDetails, setSelectedDetails] = useState<Product | null>(null);
  const [shortlist, setShortlist] = useState<ShortlistItem[]>([]);
  const [threadId, setThreadId] = useState<string>(initialThreadId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("catalog");
  const [focus, setFocus] = useState<CatalogFocus | null>(null);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [details, setDetails] = useState<{ product: Product; onUse?: () => void } | null>(null);
  const [toast, setToast] = useState<ShortlistToastData | null>(null);
  const [shortlistPulse, setShortlistPulse] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(THREAD_KEY, threadId);
  }, [threadId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/state?thread_id=${encodeURIComponent(threadId)}`)
      .then((response) =>
        readJsonResponse<{ shortlist: ShortlistItem[]; selected_product: Product | null }>(response)
      )
      .then((data) => {
        if (cancelled) return;
        setShortlist(data.shortlist ?? []);
        setSelected(data.selected_product ?? null);
      })
      .catch(() => {
        // A fresh thread has no saved state yet.
      });
    return () => {
      cancelled = true;
    };
  }, [threadId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!selected) {
      setSelectedDetails(null);
      return;
    }
    setSelectedDetails(selected);
    let cancelled = false;
    const controller = new AbortController();
    fetch(`/api/products/${encodeURIComponent(selected.id)}`, { signal: controller.signal })
      .then((response) => readJsonResponse<{ product: Product }>(response))
      .then((data) => {
        if (!cancelled) setSelectedDetails(data.product);
      })
      .catch(() => {
        // The compact selected row is enough for the first render.
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selected?.id]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/products")
      .then((response) => {
        if (!response.ok) throw new Error("Could not load the catalog.");
        return response.json() as Promise<{ products: Product[] }>;
      })
      .then((data) => {
        if (!cancelled) setProducts(data.products);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function sendMessage(raw: string, displayText?: string, openDetailsOnSelect = false) {
    const text = raw.trim();
    if (!text || loading) return;
    setError(null);
    setMessages((previous) => [
      ...previous,
      { id: newId(), role: "user", content: displayText || text },
    ]);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, thread_id: threadId }),
      });
      const data = await readJsonResponse<ChatResponse>(response);

      setMessages((previous) => [
        ...previous,
        {
          id: newId(),
          role: "assistant",
          content: data.reply,
          results: data.results ?? [],
          status: data.status,
        },
      ]);
      const selectedProduct = data.selected_product ?? null;
      setSelected(selectedProduct);
      setShortlist(data.shortlist ?? []);

      const added = data.added_to_shortlist ?? [];
      if (added.length) notifyShortlistAdded(added);

      if (data.results?.length) {
        setFocus({ ids: data.results.map((product) => product.id), query: text });
        if (!openDetailsOnSelect) {
          setView("catalog");
          setInspectorOpen(false);
        }
      }
      if (openDetailsOnSelect && selectedProduct) {
        setView("catalog");
        setInspectorOpen(true);
      }
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "Unexpected error.";
      setError(detail);
      setMessages((previous) => [
        ...previous,
        {
          id: newId(),
          role: "assistant",
          content:
            "I hit an error while talking to the catalog. Check that the API and DeepSeek key are running, then try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function notifyShortlistAdded(added: AddedShortlistItem[]) {
    const units = added.reduce(
      (sum, item) => sum + (item.added_quantity ?? item.quantity ?? 0),
      0
    );
    const detail =
      added.length === 1
        ? `${units} × ${added[0].name} added`
        : `${added.length} products · ${units} units added`;
    setToast({
      title: "Added to shortlist",
      detail,
      actionLabel: "View shortlist",
      onAction: () => {
        setView("shortlist");
        setToast(null);
      },
    });
    setShortlistPulse(true);
    window.setTimeout(() => setShortlistPulse(false), 2600);
  }

  async function addShortlist(product: Product, quantity = 1) {
    if (addingId) return;
    setAddingId(product.id);
    setError(null);
    try {
      const response = await fetch("/api/shortlist/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread_id: threadId, product_id: product.id, quantity }),
      });
      const data = await readJsonResponse<{
        shortlist?: ShortlistItem[];
        selected_product?: Product | null;
        added_to_shortlist?: AddedShortlistItem[];
      }>(response);
      setShortlist(data.shortlist ?? []);
      setSelected(data.selected_product ?? product);
      if (data.added_to_shortlist?.length) notifyShortlistAdded(data.added_to_shortlist);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add this product.");
    } finally {
      setAddingId(null);
    }
  }

  function newChat() {
    setThreadId(newId());
    setMessages([]);
    setSelected(null);
    setSelectedDetails(null);
    setShortlist([]);
    setError(null);
    setFocus(null);
    setView("catalog");
    setDetails(null);
    setToast(null);
    setShortlistPulse(false);
    setAddingId(null);
    setInspectorOpen(false);
  }

  async function openDetails(product: Product, onUse?: () => void) {
    setDetails({ product, onUse });
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`);
      if (!response.ok) return;
      const data = (await response.json()) as { product: Product };
      setDetails((current) =>
        current && current.product.id === product.id
          ? { ...current, product: { ...current.product, ...data.product } }
          : current
      );
    } catch {
      // Keep the compact card data if the detail request fails.
    }
  }

  async function adjustShortlist(productId: string, delta: number) {
    if (adjustingId) return;
    setAdjustingId(productId);
    setError(null);
    try {
      const response = await fetch("/api/shortlist/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread_id: threadId, product_id: productId, delta }),
      });
      const data = await readJsonResponse<{ shortlist?: ShortlistItem[] }>(response);
      setShortlist(data.shortlist ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the shortlist.");
    } finally {
      setAdjustingId(null);
    }
  }

  const tabs: { id: View; label: string; icon: typeof LayoutGrid; mobileOnly?: boolean }[] = [
    { id: "catalog", label: "Catalog", icon: LayoutGrid },
    { id: "shortlist", label: "Shortlist", icon: ShoppingCart },
    { id: "assistant", label: "Assistant", icon: Sparkles, mobileOnly: true },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl lg:px-6">
        <div className="flex min-w-0 items-center gap-3 lg:gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-sky-600 text-white shadow-sm">
              <PackageSearch className="h-4 w-4" />
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold tracking-tight text-slate-900">Sudu Catalog</p>
              <p className="text-[9px] uppercase tracking-[0.2em] text-slate-400">Research workspace</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 rounded-xl bg-slate-100/80 p-1">
            {tabs.map(({ id, label, icon: Icon, mobileOnly }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition sm:px-3 sm:text-xs",
                  view === id
                    ? "bg-white text-slate-900 shadow-sm"
                    : id === "shortlist" && shortlistPulse
                      ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                      : "text-slate-500 hover:text-slate-800",
                  mobileOnly && "lg:hidden"
                )}
              >
                <span className="relative inline-flex">
                  <Icon className="h-3.5 w-3.5" />
                  {id === "shortlist" && shortlist.length > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-teal-600 px-0.5 text-[8px] font-bold leading-none text-white">
                      {shortlist.length}
                    </span>
                  )}
                </span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Light theme" : "Dark theme"}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="sm" onClick={newChat}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New chat</span>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {view === "catalog" && (
            <CatalogView
              products={products}
              loading={productsLoading}
              focus={focus}
              selected={selected}
              onDetails={(product) => {
                setSelected(product);
                setInspectorOpen(true);
              }}
              onAdd={(product) => void addShortlist(product)}
              addingId={addingId}
              inspectorProduct={selectedDetails ?? selected}
              inspectorOpen={inspectorOpen}
              onInspectorClose={() => setInspectorOpen(false)}
              onInspectorAdd={(product, quantity) => void addShortlist(product, quantity)}
              onClearFocus={() => setFocus(null)}
            />
          )}
          {view === "shortlist" && (
            <ShortlistView
              items={shortlist}
              onDetails={(item) => void openDetails(item)}
              onClear={() => {
                if (!isDesktop()) setView("assistant");
                void sendMessage("clear the shortlist");
              }}
              onBrowse={() => setView("catalog")}
              onAdjust={(productId, delta) => void adjustShortlist(productId, delta)}
              adjustingId={adjustingId}
              error={error}
            />
          )}
          {view === "assistant" && (
            <div className="h-full lg:hidden">
              <ChatPanel
                messages={messages}
                loading={loading}
                error={error}
                onSend={(message, display) => void sendMessage(message, display)}
                onOption={(value, label) => void sendMessage(value, label, true)}
                onDetails={(product, onUse) => void openDetails(product, onUse)}
                onNewChat={newChat}
              />
            </div>
          )}
        </main>

        <aside className="hidden w-[390px] shrink-0 border-l border-slate-200/70 lg:block">
          <ChatPanel
            messages={messages}
            loading={loading}
            error={error}
            onSend={(message, display) => void sendMessage(message, display)}
            onOption={(value, label) => void sendMessage(value, label, true)}
            onDetails={(product, onUse) => void openDetails(product, onUse)}
            onNewChat={newChat}
          />
        </aside>
      </div>

      {details && (
        <ProductDetailsDialog
          product={details.product}
          onClose={() => setDetails(null)}
          onUse={details.onUse}
        />
      )}

      {toast && <ShortlistToast {...toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
