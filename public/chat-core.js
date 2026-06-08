// Shared chat engine for both the floating widget and the inline page section.
// Renders the same DOM/class structure; each host page supplies its own CSS.
//
// initChat({ messagesEl, inputEl, sendEl, chipsEl, starters, greeting, productLayout })
//   productLayout(blockLayout) -> css class for the product container
//     (widget: passthrough carousel/grid/compare; page: carousel->grid)

export function initChat(config) {
  const { messagesEl, inputEl, sendEl, chipsEl } = config;
  const starters = config.starters ?? [];
  const greeting = config.greeting ?? "";
  const productLayout =
    config.productLayout ??
    ((l) => (l === "grid" ? "grid" : l === "compare" ? "compare" : "carousel"));

  let busy = false;
  let history = []; // [{role, content}] — sent each turn (stateless server)
  let turnText = ""; // assistant text accumulated during the current turn
  let currentBubble = null;

  // ---------- helpers ----------
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const escapeHtml = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  function renderMarkdown(text) {
    let t = escapeHtml(text);
    t = t.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>',
    );
    t = t.replace(
      /(^|[^"=])(https?:\/\/[^\s<]+)/g,
      '$1<a href="$2" target="_blank" rel="noopener">Link</a>',
    );
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return t
      .split(/\n{2,}/)
      .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  const fmtPrice = (n) =>
    typeof n === "number"
      ? n.toLocaleString("de-DE", { style: "currency", currency: "EUR" })
      : "";

  function stars(rating) {
    if (rating == null) return "";
    const full = Math.round(rating);
    return "★".repeat(full) + "☆".repeat(Math.max(0, 5 - full));
  }

  const scrollDown = () => (messagesEl.scrollTop = messagesEl.scrollHeight);

  const botSvg =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a3 3 0 0 1 3 3v0h0a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h0a3 3 0 0 1 3-3Z"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/></svg>';

  // ---------- message rendering ----------
  function addUser(text) {
    const row = el("div", "row user");
    row.appendChild(el("div", "bubble", escapeHtml(text)));
    messagesEl.appendChild(row);
    scrollDown();
  }

  function newBotBubble() {
    const row = el("div", "row bot");
    row.appendChild(el("div", "bubble-avatar", botSvg));
    const bubble = el("div", "bubble");
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollDown();
    return bubble;
  }

  function showStatus(label) {
    removeStatus();
    const s = el("div", "status");
    s.id = "status";
    s.innerHTML = `<span class="typing"><span></span><span></span><span></span></span> ${label}`;
    messagesEl.appendChild(s);
    scrollDown();
  }
  function removeStatus() {
    messagesEl.querySelector("#status")?.remove();
  }

  const TOOL_LABELS = {
    search_products: "Suche passende Produkte…",
    compare_offers: "Vergleiche Preise der Shops…",
    find_similar: "Suche Alternativen…",
    show_products: "Bereite Empfehlungen auf…",
  };

  // ---------- product cards ----------
  function cardHtml(item, idx) {
    const img = item.image
      ? `<div class="imgwrap">${idx === 0 ? '<span class="badge">Top-Tipp</span>' : ""}<img src="${item.image}" loading="lazy" alt=""></div>`
      : `<div class="imgwrap"></div>`;
    const price = item.total_eur ?? item.price_eur;
    const ship =
      item.shipping_eur != null && item.shipping_eur > 0
        ? `inkl. ${fmtPrice(item.shipping_eur)} Versand`
        : "inkl. Versand";
    const rating = item.shop_rating
      ? `<span class="stars" title="${item.shop_rating}">${stars(item.shop_rating)}</span>`
      : "";
    const buy = item.url
      ? `<a class="buy" href="${item.url}" target="_blank" rel="noopener">Zum Shop</a>`
      : "";
    return `
      <div class="card">
        ${img}
        <div class="body">
          <div class="name">${escapeHtml(item.name || "")}</div>
          <div class="shop">${escapeHtml(item.shop || item.brand || "")} ${rating}</div>
          <div class="price">${fmtPrice(price)}</div>
          <div class="ship">${ship}</div>
          ${buy}
        </div>
      </div>`;
  }

  function addProducts(block) {
    removeStatus();
    const wrap = el("div", "products");
    if (block.title) wrap.appendChild(el("div", "heading", escapeHtml(block.title)));
    const cards = el("div", productLayout(block.layout));
    cards.innerHTML = block.items.map((it, i) => cardHtml(it, i)).join("");
    wrap.appendChild(cards);
    messagesEl.appendChild(wrap);
    scrollDown();
  }

  // ---------- streaming ----------
  function ensureBubble() {
    if (!currentBubble) {
      removeStatus();
      currentBubble = newBotBubble();
      currentBubble._raw = "";
    }
    return currentBubble;
  }

  async function send(message) {
    if (busy || !message.trim()) return;
    busy = true;
    sendEl.disabled = true;
    if (chipsEl) chipsEl.style.display = "none";
    addUser(message);
    inputEl.value = "";
    inputEl.style.height = "auto";
    currentBubble = null;
    turnText = "";
    showStatus("Denkt nach…");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      if (!res.ok || !res.body) throw new Error("Verbindungsfehler");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          handleEvent(JSON.parse(line.slice(5).trim()));
        }
      }
    } catch (err) {
      ensureBubble().innerHTML = renderMarkdown(
        "⚠️ " + (err.message || "Etwas ist schiefgelaufen."),
      );
    } finally {
      removeStatus();
      history.push({ role: "user", content: message });
      if (turnText.trim()) history.push({ role: "assistant", content: turnText.trim() });
      if (history.length > 12) history = history.slice(-12);
      busy = false;
      sendEl.disabled = false;
      inputEl.focus();
    }
  }

  function handleEvent(ev) {
    switch (ev.type) {
      case "tool_call":
        showStatus(TOOL_LABELS[ev.tool] || "Arbeitet…");
        break;
      case "token": {
        const b = ensureBubble();
        b._raw += ev.text || "";
        turnText += ev.text || "";
        b.innerHTML = renderMarkdown(b._raw);
        scrollDown();
        break;
      }
      case "products":
        addProducts(ev.products);
        currentBubble = null; // text after the cards starts a fresh bubble
        break;
      case "error":
        ensureBubble().innerHTML += renderMarkdown("\n\n⚠️ " + (ev.error || "Fehler"));
        break;
      case "done":
        removeStatus();
        break;
    }
  }

  // ---------- wiring ----------
  if (chipsEl) {
    chipsEl.innerHTML = "";
    starters.forEach((s) => {
      const c = el("button", "chip", escapeHtml(s.label));
      c.onclick = () => send(s.query);
      chipsEl.appendChild(c);
    });
  }

  inputEl.addEventListener("input", () => {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 140) + "px";
  });
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(inputEl.value);
    }
  });
  sendEl.onclick = () => send(inputEl.value);

  if (greeting) {
    const b = newBotBubble();
    b.innerHTML = renderMarkdown(greeting);
  }

  return { send };
}
