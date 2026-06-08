// Floating widget — thin wrapper around the shared chat engine.
import { initChat } from "/chat-core.js";

initChat({
  messagesEl: document.getElementById("messages"),
  inputEl: document.getElementById("input"),
  sendEl: document.getElementById("send"),
  chipsEl: document.getElementById("chips"),
  // Widget keeps the model's chosen layout (carousel by default).
  productLayout: (l) => (l === "grid" ? "grid" : l === "compare" ? "compare" : "carousel"),
  starters: [
    { label: "🎧 Kopfhörer bis 150 €", query: "Empfiehl mir kabellose Kopfhörer bis 150 €" },
    { label: "🤖 Saugroboter", query: "Bester Saugroboter mit Wischfunktion?" },
    { label: "☕ Espressomaschinen", query: "Vergleiche zwei gute Espressomaschinen" },
    { label: "📱 iPhone 15 günstig", query: "Wo finde ich das günstigste iPhone 15?" },
  ],
  greeting:
    "Hallo! 👋 Ich bin dein **preistip-Berater**. Sag mir, wonach du suchst — ich vergleiche Preise über viele Shops, zeige dir die Unterschiede und empfehle dir das beste Angebot.",
});
