import { soluteGet } from "./client.js";
import type { SearchItem, SearchResponse } from "./types.js";

/** Compact, LLM-friendly representation of an offer/product. */
export interface CompactItem {
  id: number;
  type: string;
  product_id?: number;
  name: string;
  brand?: string;
  shop?: string;
  shop_rating?: number | null;
  price_eur?: number;
  shipping_eur?: number;
  total_eur?: number;
  availability?: number | null;
  image?: string;
  url?: string; // clickout
  short_description?: string;
}

const cents = (v?: number) => (typeof v === "number" ? Math.round(v) / 100 : undefined);

function compact(item: SearchItem): CompactItem {
  const desc = item.description ?? undefined;
  return {
    id: item.id,
    type: item.type,
    product_id: item.product_id,
    name: item.name,
    brand: item.brand?.name,
    shop: item.shop?.name,
    shop_rating: item.shop?.user_review_summary?.rating ?? null,
    price_eur: cents(item.price?.amount),
    shipping_eur: cents(item.price?.shipping),
    total_eur: cents(item.price?.total),
    availability: item.availability ?? null,
    image: item.main_image || item.images?.[0]?.url,
    url: item.clickout_url,
    short_description: desc ? desc.replace(/\s+/g, " ").slice(0, 280) : undefined,
  };
}

export interface SearchOptions {
  q: string;
  limit?: number;
  sort?: string; // e.g. "auto", "price", "-deal_score"
  document_types?: string; // "offer" | "product" | "product_offer" | ...
  filters?: Record<string, string>; // solute filter object, json-string values
  group_by?: string;
}

export async function searchProducts(opts: SearchOptions): Promise<{
  query: string;
  items: CompactItem[];
}> {
  const params: Record<string, string | number> = {
    q: opts.q,
    offset: 0,
    limit: opts.limit ?? 8,
    sort: opts.sort ?? "auto",
    document_types: opts.document_types ?? "product",
    fuzzy_threshold: 1,
    shop_diversity: "true",
  };
  if (opts.group_by) params.group_by = opts.group_by;
  // solute takes filters as repeated query params keyed by filter name with json-string values
  if (opts.filters) {
    for (const [k, v] of Object.entries(opts.filters)) params[`filters[${k}]`] = v;
  }
  const data = await soluteGet<SearchResponse>("/search-results", params);
  return { query: data.query, items: (data.items ?? []).map(compact) };
}

/** All offers for a product, across shops — the core price comparison.
 *  Note: the /offers endpoint takes no query params, so we slice client-side. */
export async function getProductOffers(productId: number, limit = 15): Promise<CompactItem[]> {
  const data = await soluteGet<{ items?: SearchItem[] }>(`/products/${productId}/offers`);
  return (data.items ?? [])
    .map(compact)
    .sort((a, b) => (a.total_eur ?? 1e12) - (b.total_eur ?? 1e12))
    .slice(0, limit);
}

export async function getCheapestOffers(productIds: number[]): Promise<CompactItem[]> {
  const ids = productIds.join(",");
  const data = await soluteGet<{ items?: SearchItem[] }>(`/products/${ids}/cheapest-offer`, {});
  return (data.items ?? []).map(compact);
}

export interface PricePoint {
  date: string;
  price_eur: number;
}

/** Normalized price history for a single product. */
export async function getPriceHistory(productId: number): Promise<PricePoint[]> {
  const data = await soluteGet<Record<string, unknown>>(`/products/${productId}/pricehistory`, {});
  // The API keys history by product id; find the first array of {date, price} points.
  const points: PricePoint[] = [];
  const walk = (val: unknown) => {
    if (Array.isArray(val)) {
      for (const p of val) {
        if (p && typeof p === "object" && "price" in p) {
          const rec = p as { date?: string; price?: number; timestamp?: string };
          points.push({
            date: rec.date ?? rec.timestamp ?? "",
            price_eur: Math.round((rec.price ?? 0)) / 100,
          });
        }
      }
    } else if (val && typeof val === "object") {
      for (const v of Object.values(val)) walk(v);
    }
  };
  walk(data);
  return points;
}

/** Offers similar to a given offer — used for recommendations. */
export async function findSimilar(offerId: number, limit = 8): Promise<CompactItem[]> {
  const data = await soluteGet<{ items?: SearchItem[] }>(`/offers/matching/${offerId}`, { limit });
  return (data.items ?? []).map(compact);
}
