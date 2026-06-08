// Inline page section — thin wrapper around the shared chat engine.
import { initChat } from "/chat-core.js";

initChat({
  messagesEl: document.getElementById("messages"),
  inputEl: document.getElementById("input"),
  sendEl: document.getElementById("send"),
  chipsEl: document.getElementById("chips"),
  // On a wide section, always use a responsive grid: 2 items sit side-by-side,
  // more items wrap cleanly — no horizontal scroll in the centered column.
  productLayout: () => "grid",
  starters: [
    { label: "🎧 Kopfhörer bis 150 €", query: "Empfiehl mir kabellose Kopfhörer bis 150 €" },
    { label: "🤖 Saugroboter", query: "Bester Saugroboter mit Wischfunktion?" },
    { label: "☕ Espressomaschinen", query: "Vergleiche zwei gute Espressomaschinen" },
    { label: "📱 iPhone 15 günstig", query: "Wo finde ich das günstigste iPhone 15?" },
    { label: "📺 OLED-TV bis 1000 €", query: "Welcher OLED-Fernseher bis 1000 € ist am besten?" },
  ],
  greeting:
    "Hallo! 👋 Ich bin dein **preistip-Berater**. Sag mir, wonach du suchst — ich vergleiche Preise über viele Shops, zeige dir die Unterschiede und empfehle dir das beste Angebot.",
});
