import {
  Anchor,
  Bell,
  Box,
  Cable,
  CircleDot,
  Clock,
  Droplets,
  Fan,
  Footprints,
  Glasses,
  Hammer,
  Hand,
  HardHat,
  Hexagon,
  LayoutGrid,
  Lightbulb,
  Paintbrush,
  Plug,
  Power,
  Ruler,
  Settings2,
  Shirt,
  ShieldCheck,
  SprayCan,
  Wrench,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Product } from "../types";
import { cn } from "../lib/utils";

const CATEGORY_META: Record<string, { icon: LucideIcon; gradient: string; ink: string }> = {
  "Cables & Wiring": { icon: Cable, gradient: "from-sky-500 via-blue-600 to-indigo-700", ink: "text-sky-50" },
  "Circuit Protection": { icon: Zap, gradient: "from-amber-500 via-orange-600 to-orange-700", ink: "text-amber-50" },
  Electrical: { icon: Plug, gradient: "from-violet-500 via-purple-600 to-fuchsia-700", ink: "text-violet-50" },
  Electricals: { icon: Lightbulb, gradient: "from-indigo-500 via-violet-600 to-purple-700", ink: "text-indigo-50" },
  Fasteners: { icon: Wrench, gradient: "from-slate-500 via-slate-600 to-slate-800", ink: "text-slate-100" },
  "Hand Tools": { icon: Hammer, gradient: "from-orange-500 via-amber-600 to-yellow-700", ink: "text-orange-50" },
  "Power Tools": { icon: Settings2, gradient: "from-rose-500 via-red-600 to-rose-800", ink: "text-rose-50" },
  "Safety Equipment": { icon: HardHat, gradient: "from-emerald-500 via-teal-600 to-teal-800", ink: "text-emerald-50" },
  "Adhesives & Sealants": { icon: Paintbrush, gradient: "from-fuchsia-500 via-pink-600 to-rose-700", ink: "text-fuchsia-50" },
  Plumbing: { icon: Droplets, gradient: "from-cyan-500 via-sky-600 to-blue-700", ink: "text-cyan-50" },
};

const FALLBACK = {
  icon: Wrench,
  gradient: "from-slate-500 via-slate-600 to-slate-800",
  ink: "text-slate-100",
};

export function getCategoryMeta(category: string) {
  return CATEGORY_META[category] ?? FALLBACK;
}

const PRODUCT_ICONS: [RegExp, LucideIcon][] = [
  [/helmet|hard hat/, HardHat],
  [/glove/, Hand],
  [/goggle/, Glasses],
  [/boot/, Footprints],
  [/vest/, Shirt],
  [/gland/, CircleDot],
  [/anchor/, Anchor],
  [/bolt|nut|washer|screw/, Hexagon],
  [/mcb|rccb|rcb|fuse/, Zap],
  [/surge|spd|arrester/, ShieldCheck],
  [/distribution board/, LayoutGrid],
  [/enclosure/, Box],
  [/panel light|led|lamp/, Lightbulb],
  [/socket/, Plug],
  [/fan/, Fan],
  [/door bell|bell/, Bell],
  [/timer|clock/, Clock],
  [/torque|spanner|wrench|pliers|screwdriver/, Wrench],
  [/tape measure|measuring tape/, Ruler],
  [/drill|grinder|saw/, Power],
  [/pipe|elbow|tap|valve/, Droplets],
  [/silicone|epoxy|sealant|insulation tape/, Paintbrush],
  [/lubricant|wd-40|spray/, SprayCan],
  [/busbar|coax|cat6|cable/, Cable],
];

export function getProductIcon(product: Product): LucideIcon {
  const name = `${product.name} ${product.code}`.toLowerCase();
  for (const [pattern, icon] of PRODUCT_ICONS) {
    if (pattern.test(name)) return icon;
  }
  return getCategoryMeta(product.category).icon;
}

interface ProductVisualProps {
  product: Product;
  className?: string;
}

export function ProductVisual({ product, className }: ProductVisualProps) {
  const meta = getCategoryMeta(product.category);
  const Icon = getProductIcon(product);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-gradient-to-br",
        meta.gradient,
        className
      )}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(255,255,255,.35), transparent 40%), linear-gradient(rgba(255,255,255,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.12) 1px, transparent 1px)",
          backgroundSize: "auto, 22px 22px, 22px 22px",
        }}
      />
      <Icon className={cn("absolute -bottom-3 -right-2 h-24 w-24 opacity-25", meta.ink)} strokeWidth={1.4} />
      <div className="relative flex h-full flex-col justify-between p-3.5">
        <span className={cn("text-[9px] font-semibold uppercase tracking-[0.16em]", meta.ink, "opacity-80")}>
          {product.category}
        </span>
        <div>
          <p className={cn("font-mono text-[10px] uppercase tracking-wider", meta.ink, "opacity-70")}>
            {product.code.trim()}
          </p>
        </div>
      </div>
    </div>
  );
}
