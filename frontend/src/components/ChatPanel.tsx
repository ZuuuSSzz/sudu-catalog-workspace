import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUp, MessageSquarePlus, Sparkles } from "lucide-react";
import type { ChatMessage as ChatMessageType, Product } from "../types";
import { Button } from "./ui/button";
import { ChatMessage } from "./ChatMessage";

interface ChatWelcomeProps {
  onPrompt: (prompt: string) => void;
}

function ChatWelcome({ onPrompt }: ChatWelcomeProps) {
  const suggestions = ["cable gland pg16", "8 way distribution board", "elcb"];
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white">
        <Sparkles className="h-4 w-4" />
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-900">Ask the catalog assistant</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        Search by name, code, trade term, or a whole sentence. Results appear in the catalog tab.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onPrompt(suggestion)}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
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

interface ChatPanelProps {
  messages: ChatMessageType[];
  loading: boolean;
  error: string | null;
  onSend: (message: string, displayText?: string) => void;
  onOption: (value: string, label?: string) => void;
  onDetails: (product: Product, onUse?: () => void) => void;
  onNewChat: () => void;
}

export function ChatPanel({
  messages,
  loading,
  error,
  onSend,
  onOption,
  onDetails,
  onNewChat,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node && (messages.length > 0 || loading)) {
      node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
    }
  }, [messages, loading]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 120)}px`;
  }, [input]);

  function send(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    setInput("");
    onSend(text);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f7f8fb]">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">Catalog assistant</p>
            <p className="text-[10px] text-slate-400">Hybrid search · clarification · shortlist</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onNewChat} aria-label="New conversation">
          <MessageSquarePlus className="h-4 w-4" />
        </Button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <ChatWelcome onPrompt={send} />
        ) : (
          <div className="space-y-5">
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                onOption={onOption}
                onDetails={onDetails}
                showResultCards={false}
              />
            ))}
            {loading && <TypingIndicator />}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <p className="font-semibold">Request failed</p>
              <p className="mt-0.5 text-rose-600">{error}</p>
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200/70 bg-white/80 p-3 backdrop-blur-xl">
        <form
          className="flex items-end gap-2 rounded-xl border border-slate-200 bg-white p-1.5 focus-within:border-teal-300 focus-within:ring-4 focus-within:ring-teal-500/10"
          onSubmit={(event) => {
            event.preventDefault();
            send(input);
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
                send(input);
              }
            }}
            placeholder="Ask for a product, code, or category…"
            className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9 shrink-0 rounded-lg bg-slate-900 hover:bg-slate-800"
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
        </form>
        <p className="mt-1.5 text-center text-[10px] text-slate-400">
          Enter to send · Shift + Enter for a new line
        </p>
      </div>
    </div>
  );
}
