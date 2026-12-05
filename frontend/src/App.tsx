import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  Boxes,
  Menu,
  MessageSquarePlus,
  PackageSearch,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "./lib/utils";
import type { ChatMessage as ChatMessageType, ChatResponse, Product, ShortlistItem } from "./types";
import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import { ProductCard } from "./components/ProductCard";
import { ShortlistPanel } from "./components/ShortlistPanel";
import { ChatMessage } from "./components/ChatMessage";
import { Welcome } from "./components/Welcome";
import { ProductDetailsDialog } from "./components/ProductDetailsDialog";

const THREAD_KEY = "sudu_thread_id";

function newThreadId() {
  return crypto.randomUUID();
}

function initialThreadId() {
  const existing = localStorage.getItem(THREAD_KEY);
  if (existing) return existing;
  const id = newThreadId();
  localStorage.setItem(THREAD_KEY, id);
  return id;
}

function TypingIndicator() {
  return (
    <div className="message-enter flex gap-3">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-600 to-sky-600 text-white shadow-sm">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white px-4 py-3.5 shadow-card">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-teal-500" />
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-teal-500 [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-teal-500 [animation-delay:300ms]" />
          </span>
          Searching the catalog…
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [shortlist, setShortlist] = useState<ShortlistItem[]>([]);
  const [threadId, setThreadId] = useState<string>(initialThreadId);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [details, setDetails] = useState<{ product: Product; onUse?: () => void } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    localStorage.setItem(THREAD_KEY, threadId);
  }, [threadId]);

  useEffect(() => {
    if (messages.length === 0 && !loading) return;
    const node = scrollRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [input]);

  async function sendMessage(raw: string, displayText?: string) {
    const text = raw.trim();
    if (!text || loading) return;
    setError(null);
    setInput("");
    setMobileOpen(false);
    setMessages((previous) => [
      ...previous,
      { id: newThreadId(), role: "user", content: displayText || text },
    ]);
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, thread_id: threadId }),
      });
      const data = (await response.json()) as ChatResponse & { detail?: string };
      if (!response.ok) throw new Error(data.detail || "The assistant could not answer.");

      setMessages((previous) => [
        ...previous,
        {
          id: newThreadId(),
          role: "assistant",
          content: data.reply,
          results: data.results ?? [],
          status: data.status,
        },
      ]);
      setSelected(data.selected_product ?? null);
      setShortlist(data.shortlist ?? []);
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "Unexpected error.";
      setError(detail);
      setMessages((previous) => [
        ...previous,
        {
          id: newThreadId(),
          role: "assistant",
          content:
            "I hit an error while talking to the catalog. Check that the API and DeepSeek key are running, then try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function newChat() {
    const id = newThreadId();
    setThreadId(id);
    setMessages([]);
    setSelected(null);
    setShortlist([]);
    setError(null);
    setInput("");
    setMobileOpen(false);
    setDetails(null);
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

  const sidebar = (
    <aside className="sidebar-texture flex h-full w-[320px] shrink-0 flex-col border-r border-white/10 text-slate-200">
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-sky-500 text-slate-950 shadow-lg shadow-teal-500/20">
          <PackageSearch className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-white">Sudu Catalog</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Research agent</p>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
        <Button
          variant="outline"
          className="w-full justify-start border-white/10 bg-white/[0.06] text-slate-200 hover:border-teal-400/40 hover:bg-white/[0.1] hover:text-white"
          onClick={newChat}
        >
          <MessageSquarePlus className="h-4 w-4" />
          New conversation
        </Button>

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Selected product
            </p>
            {selected && <CheckDot />}
          </div>
          {selected ? (
            <ProductCard
              product={selected}
              selected
              compact
              onDetails={() => void openDetails(selected)}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-4 text-center">
              <Boxes className="mx-auto h-5 w-5 text-slate-500" />
              <p className="mt-2 text-xs font-medium text-slate-400">No product selected</p>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">
                Search and pick a result to see it here.
              </p>
            </div>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Shortlist
            </p>
            <span className="text-[10px] font-medium text-slate-500">{shortlist.length} lines</span>
          </div>
          <ShortlistPanel items={shortlist} />
        </section>
      </div>

      <div className="border-t border-white/10 px-5 py-4">
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
          <span>63 products · 10 categories</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Badge variant="outline" className="border-white/10 bg-white/[0.04] text-slate-400">
            DeepSeek
          </Badge>
          <Badge variant="outline" className="border-white/10 bg-white/[0.04] text-slate-400">
            Hybrid search
          </Badge>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-full overflow-hidden">
      <div className="hidden lg:flex">{sidebar}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 h-full">{sidebar}</div>
          <button
            type="button"
            className="absolute right-4 top-4 z-20 rounded-full bg-white p-2 text-slate-700 shadow-lg"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Catalog workspace
              </p>
              <h1 className="truncate text-sm font-semibold tracking-tight text-slate-900">
                Product research
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success" className="hidden sm:inline-flex">
              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-teal-500" />
              Hybrid search
            </Badge>
            <Badge variant="outline" className="hidden md:inline-flex">
              DeepSeek
            </Badge>
            <Button variant="ghost" size="sm" onClick={newChat}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </Button>
          </div>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-4xl px-4 py-8 lg:px-8">
            {messages.length === 0 ? (
              <Welcome onPrompt={(prompt) => void sendMessage(prompt)} />
            ) : (
              <div className="space-y-6">
                {messages.map((message) => (
                  <ChatMessage
                    key={message.id}
                    message={message}
                    onOption={(value, label) => void sendMessage(value, label)}
                    onDetails={(product, onUse) => void openDetails(product, onUse)}
                  />
                ))}
                {loading && <TypingIndicator />}
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Request failed</p>
                  <p className="mt-0.5 text-rose-600">{error}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-200/70 bg-white/85 px-4 py-4 backdrop-blur-xl lg:px-8">
          <form
            className="composer-shadow mx-auto flex max-w-4xl items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 focus-within:border-teal-300 focus-within:ring-4 focus-within:ring-teal-500/10"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask for a product, a code, or a category…"
              className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            />
            <Button
              type="submit"
              size="icon"
              className="h-10 w-10 shrink-0 rounded-xl bg-slate-900 hover:bg-slate-800"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          </form>
          <p className="mx-auto mt-2 max-w-4xl text-center text-[10px] text-slate-400">
            Enter to send · Shift + Enter for a new line · The agent asks when the catalog is ambiguous
          </p>
        </footer>
      </main>

      {details && (
        <ProductDetailsDialog
          product={details.product}
          onClose={() => setDetails(null)}
          onUse={details.onUse}
        />
      )}
    </div>
  );
}

function CheckDot() {
  return <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />;
}
