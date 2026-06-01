import {
  searchProducts,
  compareOffersById,
  findSimilar,
  showProducts,
  type ShowProductsPayload,
} from "./toolImpl.js";
import type { Session } from "./session.js";

export interface ToolOutcome {
  result: unknown; // fed back to the model
  ui?: ShowProductsPayload; // forwarded to the widget as a `products` event
}

/** Execute a single tool call by name. */
export async function runTool(
  name: string,
  args: Record<string, unknown>,
  session: Session,
): Promise<ToolOutcome> {
  switch (name) {
    case "search_products":
      return { result: await searchProducts(args, session) };
    case "compare_offers":
      return { result: await compareOffersById(args, session) };
    case "find_similar":
      return { result: await findSimilar(args, session) };
    case "show_products": {
      const { ui, result } = await showProducts(args, session);
      return { result, ui };
    }
    default:
      return { result: { error: `Unknown tool: ${name}` } };
  }
}
