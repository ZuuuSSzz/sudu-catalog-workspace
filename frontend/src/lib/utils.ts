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

export async function readJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? (data as { detail?: unknown }).detail
        : null;
    const message =
      typeof detail === "string"
        ? detail
        : detail
          ? JSON.stringify(detail)
          : text?.trim() || response.statusText || `HTTP ${response.status}`;
    throw new Error(message);
  }

  if (data === null) throw new Error("The server returned an invalid response.");
  return data as T;
}
