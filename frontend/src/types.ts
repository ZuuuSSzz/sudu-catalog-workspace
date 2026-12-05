export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  price: number | null;
  currency: string;
  uom: string;
  stock: number | null;
  description?: string;
}

export interface ShortlistItem extends Product {
  quantity: number;
}

export interface ChatResponse {
  reply: string;
  status: string | null;
  results: Product[];
  selected_product: Product | null;
  shortlist: ShortlistItem[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  results?: Product[];
  status?: string | null;
}
