import { chatTurn } from "./orchestrator.js";
import { ephemeralSession } from "./session.js";

/** Shared chat-streaming logic used by both the dev server and the Vercel
 *  serverless function. Runs one turn and forwards client-relevant events
 *  (tokens, lightweight tool status, product blocks, done, error) via `send`.
 *  Verbose tool payloads are filtered out — the widget doesn't need them. */
export async function streamChat(
  message: string,
  history: unknown,
  send: (event: unknown) => void,
): Promise<void> {
  const session = ephemeralSession(history);
  try {
    for await (const ev of chatTurn(session, message)) {
      if (ev.type === "tool_result") continue;
      if (ev.type === "tool_call") {
        send({ type: "tool_call", tool: ev.tool });
        continue;
      }
      send(ev);
    }
  } catch (err) {
    send({ type: "error", error: (err as Error).message });
  }
}
