# preistip-bot

AI shopping/price-comparison assistant for **preistip.de**. The model reasons over the
live **solute Syndication API** via OpenAI tool-calling — no scripted flows.

It contains the **AI core** (solute tools + OpenAI tool-calling orchestrator) and a
**polished embeddable chat widget** that streams text *and* rich product cards
(carousel / grid / side-by-side compare), styled to match preistip.de.

## Run

```bash
cp .env.example .env   # fill in OPENAI_API_KEY and SOLUTE_AUTH
npm install

npm run dev            # widget + chat API at http://localhost:3000 (auto-reload)
npm run cli            # or talk to it from the terminal
```

Embed on preistip.de — **one line** adds a floating chat launcher (bubble bottom-right
that opens the widget in a panel):

```html
<script src="https://YOUR-DEPLOY-URL/embed.js" defer></script>
```

Optional overrides on that tag: `data-url="…"` (widget URL, defaults to the script's
origin) and `data-greeting="…"` (attention-bubble text; `data-greeting=""` hides it).
The launcher injects into Shadow DOM so it can't clash with the host page's CSS, loads
the iframe lazily on first open, and goes full-screen on mobile. See `public/demo.html`
for a working example (open `/demo.html` on the dev server).

Or embed the compact panel directly as a plain iframe (no launcher):

```html
<iframe src="https://YOUR-DEPLOY-URL/" style="border:0;width:420px;height:640px"
        title="preistip Assistent" loading="lazy"></iframe>
```

### Inline "section" embed (full-width, ChatGPT/Claude-style)

For a chat that lives **inside a page as a section** (centered conversation column,
heading on top, products as a responsive grid), embed `/page.html`:

```html
<iframe src="https://YOUR-DEPLOY-URL/page.html"
        style="border:0;width:100%;height:680px" title="preistip Preisberater"></iframe>
```

`/page.html` also works as a standalone full-page chat (just open the URL). The
floating launcher and this section share one engine (`public/chat-core.js`); they
differ only in layout and product display (carousel vs responsive grid).

## How rich product display works

The model decides what to show and calls the `show_products` tool with item ids +
a layout. The backend resolves those ids from the session cache, enriches abstract
products with their cheapest offer (price/shop/buy-link), and streams a `products`
event. The widget renders it as cards. Text and product blocks stream on the same
connection, so the chat reads as: *intro → cards → reasoning/pick*.

Chat stream events (SSE over `POST /api/chat`): `token`, `tool_call`, `products`,
`done`, `error`.

## Architecture

```
src/
  config.ts            env (OpenAI key/model, solute base url + auth header)
  solute/
    client.ts          authed GET wrapper + error handling
    types.ts           response types (NOTE: solute prices are in CENTS)
    endpoints.ts       searchProducts / getProductOffers / cheapest / findSimilar
                       -> normalizes to compact, EUR, LLM-friendly items
  ai/
    systemPrompt.ts    assistant persona + rules
    tools.ts           OpenAI tool (function) schemas
    toolImpl.ts        tool args -> solute endpoint calls
    runTools.ts        dispatch by tool name
    orchestrator.ts    streaming tool-calling loop (yields tokens + tool events)
    session.ts         per-conversation history + item cache (for show_products)
  server.ts            dev server: serves public/ + streaming /api/chat (SSE)
  cli.ts               terminal harness
public/
  chat-core.js         shared chat engine (streaming, markdown, product cards)
  index.html           floating-widget UI (compact panel, carousel layout)
  app.js               widget wrapper around chat-core
  page.html            inline section / standalone page (centered column + grid)
  page.js              page wrapper around chat-core
  embed.js             floating launcher (one-line embed, Shadow DOM, lazy iframe)
  demo.html            simulated preistip.de page to test the launcher
```

Design tokens taken from preistip.de: primary `#1484a9`, light `#05b9f5`,
text `#333`, grey `#f5f5f5`, price-green `#00a652`, font Montserrat, card radius 6px.

## solute API notes (learned from the live API)

- **Prices are in cents** (integer). We convert to EUR everywhere.
- `GET /products/{id}/offers` takes **no query params** (sending `limit` => 400). We slice client-side.
- `GET /products/{id}/pricehistory` needs the **`product_history` capability**, which the
  current API user lacks (403). The `get_price_history` tool is disabled in `ai/tools.ts`;
  re-enable it once solute grants the capability.
- Auth is HTTP **Basic** via the `Authorization` header (`SOLUTE_AUTH` in `.env`).

## Model

Defaults to `gpt-5.5` (configurable via `OPENAI_MODEL`). Uses Chat Completions with
streaming + parallel tool calls.
