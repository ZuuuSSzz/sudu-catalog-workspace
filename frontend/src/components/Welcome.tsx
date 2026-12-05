import { ArrowUpRight, Layers, Search, Sparkles } from "lucide-react";

interface WelcomeProps {
  onPrompt: (prompt: string) => void;
}

const suggestions = [
  {
    icon: Search,
    title: "Ambiguous search",
    description: "“cable gland pg16” — see the clarification flow.",
    prompt: "cable gland pg16",
  },
  {
    icon: Layers,
    title: "Find a component",
    description: "“8 way distribution board” — exact catalog match.",
    prompt: "8 way distribution board",
  },
  {
    icon: Sparkles,
    title: "Try a trade term",
    description: "“elcb” or “dynabolt” — semantic + alias matching.",
    prompt: "elcb",
  },
];

export function Welcome({ onPrompt }: WelcomeProps) {
  return (
    <div className="hero-grid rounded-3xl border border-slate-200/70 bg-white/60 px-6 py-10 shadow-panel sm:px-10 sm:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-teal-700">
          <Sparkles className="h-3.5 w-3.5" />
          Catalog research
        </span>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Find the right part,
          <span className="gradient-text"> without the guesswork.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
          Ask in plain language. The assistant searches 63 products with semantic and keyword
          matching, asks when the catalog is ambiguous, and keeps a live shortlist.
        </p>
      </div>

      <div className="mx-auto mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
        {suggestions.map(({ icon: Icon, title, description, prompt }) => (
          <button
            key={title}
            type="button"
            onClick={() => onPrompt(prompt)}
            className="group rounded-2xl border border-slate-200/90 bg-white/85 p-4 text-left transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-card"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition group-hover:bg-teal-600 group-hover:text-white">
                <Icon className="h-4 w-4" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-teal-600" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
