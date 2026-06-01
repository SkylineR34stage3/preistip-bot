import type { ChatMessage } from "./orchestrator.js";
import type { CompactItem } from "../solute/endpoints.js";

/** Per-conversation state: history + a cache of every item the model has seen,
 *  so the show_products tool can resolve ids to full card data. */
export interface Session {
  id: string;
  history: ChatMessage[];
  items: Map<number, CompactItem>;
  createdAt: number;
  lastSeen: number;
}

const sessions = new Map<string, Session>();
const TTL_MS = 1000 * 60 * 60; // 1h idle

export function getSession(id: string): Session {
  let s = sessions.get(id);
  const now = Date.now();
  if (!s) {
    s = { id, history: [], items: new Map(), createdAt: now, lastSeen: now };
    sessions.set(id, s);
  }
  s.lastSeen = now;
  return s;
}

/** Build a throwaway session seeded with client-supplied history. Used by the
 *  HTTP/serverless path, where nothing is stored server-side between requests.
 *  Only user/assistant text turns are kept (tool traces aren't needed for
 *  context and keep the payload small). History is capped to the last N turns. */
export function ephemeralSession(rawHistory: unknown, maxTurns = 12): Session {
  const history: ChatMessage[] = Array.isArray(rawHistory)
    ? rawHistory
        .filter(
          (m): m is { role: "user" | "assistant"; content: string } =>
            !!m &&
            typeof m === "object" &&
            (m as { role?: unknown }).role !== undefined &&
            ["user", "assistant"].includes((m as { role: string }).role) &&
            typeof (m as { content?: unknown }).content === "string",
        )
        .slice(-maxTurns)
        .map((m) => ({ role: m.role, content: m.content }))
    : [];
  const now = Date.now();
  return { id: "ephemeral", history, items: new Map(), createdAt: now, lastSeen: now };
}

export function rememberItems(session: Session, items: CompactItem[]): void {
  for (const it of items) session.items.set(it.id, it);
}

/** Opportunistic cleanup of idle sessions. */
export function sweepSessions(): void {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.lastSeen > TTL_MS) sessions.delete(id);
}
