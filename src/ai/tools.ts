import type OpenAI from "openai";

/** Tool (function) definitions exposed to the model. */
export const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_products",
      description:
        "Search the preistip.de catalog for products or offers by free text. Use for any 'find me…' request. Returns compact items with price (EUR), shop, brand, image, product_id and a clickout url.",
      parameters: {
        type: "object",
        properties: {
          q: { type: "string", description: "Search query, e.g. 'kabelloser Staubsauger'." },
          document_types: {
            type: "string",
            enum: ["product", "offer", "product_offer"],
            description:
              "'product' for comparison/recommendation (default), 'offer' for individual shop offers, 'product_offer' for price-comparison view.",
          },
          sort: {
            type: "string",
            enum: ["auto", "price", "-price", "popularity", "rating", "-deal_score"],
            description: "Sort order. Use 'price' for cheapest first, '-deal_score' for best deals.",
          },
          min_price_eur: { type: "number", description: "Minimum price in euros." },
          max_price_eur: { type: "number", description: "Maximum price in euros." },
          limit: { type: "number", description: "Max results (default 8, max 20)." },
        },
        required: ["q"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_offers",
      description:
        "Get all offers for ONE product across different shops, cheapest first. Use this for price comparison once you know the product_id (from search_products).",
      parameters: {
        type: "object",
        properties: {
          product_id: { type: "number", description: "The product_id to compare offers for." },
          limit: { type: "number", description: "Max offers (default 15)." },
        },
        required: ["product_id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "show_products",
      description:
        "Render product cards in the chat UI. Call this to VISUALLY present products you want the user to see (your picks, a comparison, or cheapest offers). Pass the ids returned by search_products / compare_offers / find_similar. Always call this for products you recommend — the cards show image, price, shop and a buy button, so you don't need to repeat those details in text.",
      parameters: {
        type: "object",
        properties: {
          ids: {
            type: "array",
            items: { type: "number" },
            description: "Item ids to display (from prior tool results), in the order to show them.",
          },
          layout: {
            type: "string",
            enum: ["carousel", "grid", "compare"],
            description:
              "'carousel' for a swipeable row of picks (default), 'grid' for a few options, 'compare' for a side-by-side comparison of 2-4 products.",
          },
          title: {
            type: "string",
            description: "Optional short heading above the cards, e.g. 'Meine Top-Empfehlungen'.",
          },
        },
        required: ["ids"],
        additionalProperties: false,
      },
    },
  },
  // NOTE: get_price_history is disabled — the current solute API user lacks the
  // 'product_history' capability (403). Re-enable here once solute grants it.
  {
    type: "function",
    function: {
      name: "find_similar",
      description:
        "Find offers similar to a given offer id. Use for alternatives/recommendations once you have an offer id.",
      parameters: {
        type: "object",
        properties: {
          offer_id: { type: "number", description: "The offer id to find alternatives for." },
          limit: { type: "number", description: "Max results (default 8)." },
        },
        required: ["offer_id"],
        additionalProperties: false,
      },
    },
  },
];
