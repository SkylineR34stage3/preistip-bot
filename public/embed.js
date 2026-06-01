/**
 * preistip assistant — floating launcher embed.
 * Drop one line on any page:
 *   <script src="https://YOUR-DEPLOY-URL/embed.js" defer></script>
 * Optional overrides on the script tag:
 *   data-url="https://YOUR-DEPLOY-URL/"   (widget url; defaults to this script's origin)
 *   data-greeting="..."                    (attention bubble text; empty string hides it)
 */
(function () {
  if (window.__preistipLauncher) return; // guard against double-inject
  window.__preistipLauncher = true;

  const script = document.currentScript;
  const origin = script ? new URL(script.src).origin : location.origin;
  const widgetUrl = (script && script.dataset.url) || origin + "/";
  const greeting =
    script && script.dataset.greeting !== undefined
      ? script.dataset.greeting
      : "👋 Hilfe beim Preisvergleich?";

  // ---- host element with shadow DOM (isolates our styles from the page) ----
  const host = document.createElement("div");
  host.setAttribute("aria-live", "polite");
  document.body.appendChild(host);
  const root = host.attachShadow({ mode: "open" });

  root.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: "Montserrat", system-ui, -apple-system, sans-serif; }
      .wrap { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; }

      .fab {
        width: 62px; height: 62px; border-radius: 50%; border: none; cursor: pointer;
        background: linear-gradient(120deg, #1484a9 0%, #05b9f5 100%);
        color: #fff; display: grid; place-items: center; position: relative;
        box-shadow: 0 8px 24px rgba(20,132,169,.45), 0 2px 6px rgba(0,0,0,.18);
        transition: transform .18s ease, box-shadow .18s ease;
      }
      .fab:hover { transform: scale(1.06); }
      .fab:active { transform: scale(.97); }
      .fab svg { width: 28px; height: 28px; transition: opacity .15s, transform .2s; position: absolute; }
      .fab .ico-close { opacity: 0; transform: rotate(-45deg) scale(.6); }
      .wrap.open .fab .ico-chat { opacity: 0; transform: rotate(45deg) scale(.6); }
      .wrap.open .fab .ico-close { opacity: 1; transform: none; }
      .fab .ping {
        position: absolute; inset: 0; border-radius: 50%;
        box-shadow: 0 0 0 0 rgba(5,185,245,.55); animation: ping 2.4s ease-out infinite;
      }
      .wrap.open .fab .ping { display: none; }
      @keyframes ping { 0%{box-shadow:0 0 0 0 rgba(5,185,245,.5)} 70%{box-shadow:0 0 0 16px rgba(5,185,245,0)} 100%{box-shadow:0 0 0 0 rgba(5,185,245,0)} }

      .bubble {
        position: absolute; right: 74px; bottom: 12px; max-width: 220px;
        background: #fff; color: #333; font-size: 13px; font-weight: 500; line-height: 1.35;
        padding: 10px 30px 10px 13px; border-radius: 14px 14px 2px 14px;
        box-shadow: 0 6px 22px rgba(0,0,0,.16); opacity: 0; transform: translateY(8px) scale(.96);
        transition: opacity .25s, transform .25s; pointer-events: none; white-space: normal;
      }
      .bubble.show { opacity: 1; transform: none; pointer-events: auto; }
      .bubble .x {
        position: absolute; top: 5px; right: 7px; cursor: pointer; color: #aab2b9;
        font-size: 15px; line-height: 1; padding: 2px;
      }

      .panel {
        position: fixed; right: 20px; bottom: 96px; width: 400px; height: min(640px, calc(100vh - 120px));
        background: #fff; border-radius: 16px; overflow: hidden;
        box-shadow: 0 18px 60px rgba(0,0,0,.28); border: 1px solid rgba(0,0,0,.06);
        transform-origin: bottom right; transform: translateY(16px) scale(.96); opacity: 0;
        pointer-events: none; transition: transform .22s cubic-bezier(.2,.8,.3,1), opacity .22s;
      }
      .wrap.open .panel { transform: none; opacity: 1; pointer-events: auto; }
      .panel iframe { width: 100%; height: 100%; border: 0; display: block; }

      @media (max-width: 480px) {
        .wrap { right: 14px; bottom: 14px; }
        .panel {
          right: 0; bottom: 0; width: 100vw; height: 100dvh; border-radius: 0; border: none;
        }
        .bubble { display: none; }
        /* When the panel is full-screen, the close button would sit on top of the
           composer — move it to the top-right, over the widget header. */
        .wrap.open .fab {
          position: fixed; top: 14px; right: 14px; bottom: auto;
          width: 40px; height: 40px;
          background: #fff; color: #1484a9;
          box-shadow: 0 2px 10px rgba(0,0,0,.22);
        }
        .wrap.open .fab svg { width: 22px; height: 22px; }
      }
    </style>

    <div class="wrap" id="wrap">
      <div class="panel" id="panel"></div>
      <div class="bubble" id="bubble"><span class="x" id="bubbleX">×</span><span id="bubbleText"></span></div>
      <button class="fab" id="fab" aria-label="Preisberater öffnen">
        <span class="ping"></span>
        <svg class="ico-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>
        <svg class="ico-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
  `;

  const wrap = root.getElementById("wrap");
  const fab = root.getElementById("fab");
  const panel = root.getElementById("panel");
  const bubble = root.getElementById("bubble");
  const bubbleX = root.getElementById("bubbleX");
  root.getElementById("bubbleText").textContent = greeting;

  let loaded = false;
  let open = false;

  function ensureIframe() {
    if (loaded) return;
    const iframe = document.createElement("iframe");
    iframe.src = widgetUrl;
    iframe.title = "preistip Assistent";
    iframe.allow = "clipboard-write";
    panel.appendChild(iframe);
    loaded = true;
  }

  function setOpen(next) {
    open = next;
    wrap.classList.toggle("open", open);
    fab.setAttribute("aria-label", open ? "Preisberater schließen" : "Preisberater öffnen");
    if (open) {
      ensureIframe();
      hideBubble();
    }
  }

  function hideBubble() {
    bubble.classList.remove("show");
  }

  fab.addEventListener("click", () => setOpen(!open));
  bubble.addEventListener("click", (e) => {
    if (e.target === bubbleX) return hideBubble();
    setOpen(true);
  });
  bubbleX.addEventListener("click", hideBubble);

  // Esc closes the panel
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) setOpen(false);
  });

  // Show the attention bubble once, shortly after load.
  if (greeting) {
    setTimeout(() => {
      if (!open) bubble.classList.add("show");
    }, 1400);
    setTimeout(hideBubble, 9000);
  }
})();
