import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, User } from "lucide-react";
import type { ChatMessage as ChatMessageType, Product } from "../types";
import { ProductCard } from "./ProductCard";

const OPTION_RE = /^\s*(\d+)\.\s+(.+)$/;
const REPLY_HINT_RE = /^Reply with the number or the product name\.?$/i;

interface ChatMessageProps {
  message: ChatMessageType;
  onOption: (value: string, label?: string) => void;
  onDetails: (product: Product, onUse?: () => void) => void;
  showResultCards?: boolean;
}

function cleanBody(content: string) {
  return content
    .split("\n")
    .filter((line) => !OPTION_RE.test(line) && !REPLY_HINT_RE.test(line.trim()))
    .join("\n")
    .trim();
}

export function ChatMessage({ message, onOption, onDetails, showResultCards = true }: ChatMessageProps) {
  const isUser = message.role === "user";
  const results = message.results ?? [];
  const showResults =
    results.length > 0 &&
    (message.status === "needs_clarification" || message.status === "selected");
  const visibleResults = message.status === "selected" ? results.slice(0, 1) : results.slice(0, 5);

  if (isUser) {
    return (
      <div className="message-enter flex justify-end gap-3">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-slate-900 px-4 py-3 text-[15px] leading-6 text-white shadow-sm">
          {message.content}
        </div>
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
          <User className="h-4 w-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="message-enter flex gap-3">
      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-600 to-sky-600 text-white shadow-sm">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-slate-200/80 bg-white px-4 py-3.5 shadow-card">
          <div className="prose-chat">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{cleanBody(message.content)}</ReactMarkdown>
          </div>

          {showResults && showResultCards && (
            <div className="mt-4 space-y-2">
              {message.status === "needs_clarification" && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Pick one to continue
                </p>
              )}
              {message.status === "selected" && (
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Best match
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {visibleResults.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    selected={message.status === "selected" && index === 0}
                    onSelect={
                      message.status === "needs_clarification"
                        ? () => onOption(String(index + 1), product.name)
                        : undefined
                    }
                    onDetails={() =>
                      onDetails(
                        product,
                        message.status === "needs_clarification"
                          ? () => onOption(String(index + 1), product.name)
                          : undefined
                      )
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {showResults && !showResultCards && message.status === "needs_clarification" && (
            <div className="mt-3 space-y-1.5">
              {visibleResults.map((product, index) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onOption(String(index + 1), product.name)}
                  className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left text-xs transition hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10px] font-semibold text-white">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                    {product.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {product.price !== null ? `${product.currency} ${product.price.toFixed(2)}` : "—"}
                  </span>
                </button>
              ))}
              <p className="pt-1 text-[10px] text-slate-400">
                The same matches are highlighted in the catalog tab.
              </p>
            </div>
          )}
        </div>
        <p className="mt-1.5 pl-1 text-[10px] text-slate-400">Catalog assistant</p>
      </div>
    </div>
  );
}
