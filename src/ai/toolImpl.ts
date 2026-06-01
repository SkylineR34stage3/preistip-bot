// Maps model tool args -> solute endpoint calls. Caches results on the session
// so show_products can later resolve ids to full card data.
import * as solute from "../solute/endpoints.js";
import type { CompactItem } from "../solute/endpoints.js";
import { rememberItems, type Session } from "./session.js";

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export async function searchProducts(args: Record<string, unknown>, session: Session) {
  const q = String(args.q ?? "").trim();
  if (!q) return { error: "q is required" };

  const min = num(args.min_price_eur);
  const max = num(args.max_price_eur);
  const filters: Record<string, string> = {};
  if (min !== undefined || max !== undefined) {
    const lo = min !== undefined ? Math.round(min * 100) : "";
    const hi = max !== undefined ? Math.round(max * 100) : "";
    filters.price = `${lo}..${hi}`;
  }

  const { items } = await solute.searchProducts({
    q,
    document_types: typeof args.document_types === "string" ? args.document_types : "product",
    sort: typeof args.sort === "string" ? args.sort : "auto",
    limit: Math.min(num(args.limit) ?? 8, 20),
    filters: Object.keys(filters).length ? filters : undefined,
  });
  rememberItems(session, items);
  return { count: items.length, items };
}

export async function compareOffersById(args: Record<string, unknown>, session: Session) {
  const productId = num(args.product_id);
  if (productId === undefined) return { error: "product_id is required" };
  const offers = await solute.getProductOffers(productId, Math.min(num(args.limit) ?? 15, 30));
  rememberItems(session, offers);
  return { product_id: productId, offer_count: offers.length, offers };
}

export async function findSimilar(args: Record<string, unknown>, session: Session) {
  const offerId = num(args.offer_id);
  if (offerId === undefined) return { error: "offer_id is required" };
  const items = await solute.findSimilar(offerId, Math.min(num(args.limit) ?? 8, 20));
  rememberItems(session, items);
  return { count: items.length, items };
}

export type ProductLayout = "carousel" | "grid" | "compare";

export interface ShowProductsPayload {
  layout: ProductLayout;
  title?: string;
  items: CompactItem[];
}

/** UI side-effect tool: resolves ids from the session cache and returns the
 *  payload the orchestrator forwards to the widget as a `products` event.
 *  Product-type items have no price/shop/buy-link of their own, so we enrich
 *  them with their cheapest offer (one batched call) before display. */
export async function showProducts(
  args: Record<string, unknown>,
  session: Session,
): Promise<{ ui?: ShowProductsPayload; result: unknown }> {
  const ids = Array.isArray(args.ids) ? args.ids.map(num).filter((n): n is number => n !== undefined) : [];
  const layout = (["carousel", "grid", "compare"] as const).includes(args.layout as ProductLayout)
    ? (args.layout as ProductLayout)
    : "carousel";
  const title = typeof args.title === "string" ? args.title : undefined;

  const items = ids
    .map((id) => session.items.get(id))
    .filter((it): it is CompactItem => Boolean(it));

  if (items.length === 0) {
    return {
      result: {
        error: "No matching items in cache. Use ids returned by search_products/compare_offers.",
      },
    };
  }

  await enrichWithCheapestOffer(items, session);

  return {
    ui: { layout, title, items },
    result: { shown: items.length, layout },
  };
}

/** For any card lacking a price, look up the product's cheapest offer to fill in
 *  price / shipping / shop / buy-link. Cached on the session to avoid refetching. */
async function enrichWithCheapestOffer(items: CompactItem[], session: Session): Promise<void> {
  const need = items.filter((it) => it.price_eur == null && it.total_eur == null);
  const productIds = need
    .map((it) => (it.type === "product" ? it.id : it.product_id))
    .filter((id): id is number => typeof id === "number");
  if (productIds.length === 0) return;

  let cheapest: CompactItem[] = [];
  try {
    cheapest = await solute.getCheapestOffers(productIds);
  } catch {
    return; // enrichment is best-effort; show the card with what we have
  }
  const byProduct = new Map<number, CompactItem>();
  for (const offer of cheapest) {
    if (typeof offer.product_id === "number") byProduct.set(offer.product_id, offer);
  }
  for (const it of need) {
    const pid = it.type === "product" ? it.id : it.product_id;
    const offer = pid != null ? byProduct.get(pid) : undefined;
    if (!offer) continue;
    it.price_eur = offer.price_eur;
    it.shipping_eur = offer.shipping_eur;
    it.total_eur = offer.total_eur;
    it.shop = offer.shop ?? it.shop;
    it.shop_rating = offer.shop_rating ?? it.shop_rating;
    it.url = offer.url ?? it.url;
    if (!it.image) it.image = offer.image;
  }
}
