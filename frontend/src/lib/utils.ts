import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(value: number | null | undefined, currency = "MYR") {
  if (value === null || value === undefined) return "Price on request";
  return `${currency} ${value.toFixed(2)}`;
}

export function formatStock(value: number | null) {
  if (value === null) return "Stock unknown";
  if (value === 0) return "Out of stock";
  return `${value.toLocaleString()} in stock`;
}
