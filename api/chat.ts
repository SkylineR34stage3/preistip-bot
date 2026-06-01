import type { VercelRequest, VercelResponse } from "@vercel/node";
import { streamChat } from "../src/ai/streamChat.js";

// Node runtime (default). Streaming SSE response.
export const config = { maxDuration: 60 };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    });
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "method not allowed" });
    return;
  }

  // Vercel parses JSON bodies automatically; fall back to manual parse if needed.
  const body =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body ?? {});
  const message = String(body.message ?? "").slice(0, 2000);
  if (!message) {
    res.status(400).json({ error: "message required" });
    return;
  }

  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "access-control-allow-origin": "*",
    "x-accel-buffering": "no",
  });
  res.flushHeaders?.();

  const send = (event: unknown) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  await streamChat(message, body.history, send);
  res.end();
}
