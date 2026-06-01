// Types reflect the actual solute Syndication API v3 responses.
// NOTE: monetary values are returned in CENTS (integer). 645 => 6.45 EUR.

export interface Price {
  currency: string; // "EUR"
  amount: number; // item price in cents
  total: number; // amount + shipping in cents
  shipping?: number; // shipping in cents
}

export interface SoluteImage {
  purpose?: string;
  url: string;
  hash?: string;
  width?: number;
  height?: number;
}

export interface Brand {
  id: number;
  name: string;
  logo_url?: string;
}

export interface Shop {
  id: number;
  name: string;
  url?: string;
  logo_url?: string;
  user_review_summary?: {
    count: number;
    rating: number | null;
  };
}

export type DocumentType = "offer" | "product" | "product_offer" | "baseproduct";

export interface SearchItem {
  id: number;
  type: DocumentType;
  name: string;
  short_name?: string | null;
  description?: string | null;
  clickout_url?: string;
  promo_text?: string;
  main_image?: string;
  images?: SoluteImage[];
  price?: Price;
  shop?: Shop;
  brand?: Brand;
  category?: { id: number; name: string } | null;
  product_id?: number;
  rating?: number | null;
  availability?: number | null;
  // products carry their cheapest/representative offer info plus an offer count
  count?: number;
  properties?: Record<string, unknown>;
}

export interface SearchResponse {
  query: string;
  items: SearchItem[];
}

export interface HistoricPrice {
  date: string; // ISO date
  price: number; // cents
}

export interface PriceHistoryResponse {
  // shape keyed by product id -> list of {date, price}; normalized by our endpoint layer
  [key: string]: unknown;
}
