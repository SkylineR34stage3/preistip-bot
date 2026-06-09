import OpenAI from "openai";
import { config } from "../config.js";
import { SYSTEM_PROMPT } from "./systemPrompt.js";
import { tools } from "./tools.js";
import { runTool } from "./runTools.js";
import type { Session } from "./session.js";
import type { ShowProductsPayload } from "./toolImpl.js";

const openai = new OpenAI({ apiKey: config.openai.apiKey });

export type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

export interface ChatEvent {
  type: "token" | "tool_call" | "tool_result" | "products" | "done" | "error";
  text?: string; // for token
  tool?: string; // for tool_call / tool_result
  args?: unknown; // for tool_call
  result?: unknown; // for tool_result
  products?: ShowProductsPayload; // for products
  error?: string;
}

const MAX_TOOL_ROUNDS = 8;

/**
 * Run one assistant turn against a session. Streams events (tokens, tool
 * activity, product blocks). Mutates session.history with the final messages.
 */
export async function* chatTurn(
  session: Session,
  userMessage: string,
): AsyncGenerator<ChatEvent, void> {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...session.history,
    { role: "user", content: userMessage },
  ];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    let stream;
    try {
      stream = await openai.chat.completions.create({
        model: config.openai.model,
        messages,
        tools,
        stream: true,
      });
    } catch (err) {
      yield { type: "error", error: (err as Error).message };
      session.history = messages.slice(1);
      return;
    }

    let content = "";
    const toolCalls: Record<number, { id: string; name: string; args: string }> = {};

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (!delta) continue;

      if (delta.content) {
        content += delta.content;
        yield { type: "token", text: delta.content };
      }

      for (const tc of delta.tool_calls ?? []) {
        const idx = tc.index;
        const slot = (toolCalls[idx] ??= { id: "", name: "", args: "" });
        if (tc.id) slot.id = tc.id;
        if (tc.function?.name) slot.name = tc.function.name;
        if (tc.function?.arguments) slot.args += tc.function.arguments;
      }
    }

    const calls = Object.values(toolCalls);

    if (calls.length === 0) {
      messages.push({ role: "assistant", content });
      session.history = messages.slice(1);
      yield { type: "done" };
      return;
    }

    messages.push({
      role: "assistant",
      content: content || null,
      tool_calls: calls.map((c) => ({
        id: c.id,
        type: "function",
        function: { name: c.name, arguments: c.args || "{}" },
      })),
    });

    for (const call of calls) {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = call.args ? JSON.parse(call.args) : {};
      } catch {
        parsed = {};
      }
      yield { type: "tool_call", tool: call.name, args: parsed };

      let outcome;
      try {
        outcome = await runTool(call.name, parsed, session);
      } catch (err) {
        outcome = { result: { error: (err as Error).message } };
      }

      if (outcome.ui) yield { type: "products", products: outcome.ui };
      yield { type: "tool_result", tool: call.name, result: outcome.result };

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(outcome.result),
      });
    }
  }

  // Tool budget exhausted: instead of surfacing a raw error, force one final
  // answer with tools disabled so the user always gets a useful reply.
  messages.push({
    role: "system",
    content:
      "You've gathered enough information. Now write your final answer to the user using what you have — do NOT call any more tools. If a comparison was requested, complete it from your own product knowledge for anything not found in the results.",
  });

  let final = "";
  try {
    const stream = await openai.chat.completions.create({
      model: config.openai.model,
      messages,
      stream: true,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) {
        final += text;
        yield { type: "token", text };
      }
    }
  } catch (err) {
    yield { type: "error", error: (err as Error).message };
    session.history = messages.slice(1);
    return;
  }

  messages.push({ role: "assistant", content: final });
  session.history = messages.slice(1);
  yield { type: "done" };
}
