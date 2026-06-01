import * as readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { chatTurn } from "./ai/orchestrator.js";
import { getSession } from "./ai/session.js";

const DIM = "\x1b[2m";
const CYAN = "\x1b[36m";
const RESET = "\x1b[0m";

async function main() {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const session = getSession("cli");

  console.log(`${CYAN}preistip.de assistant${RESET} — type a question (Ctrl+C to quit)\n`);

  // Allow a one-shot question via argv for quick testing: npm run cli -- "find a vacuum"
  const oneShot = process.argv.slice(2).join(" ").trim();

  const ask = async (msg: string) => {
    process.stdout.write(`\n${CYAN}assistant${RESET} `);
    for await (const ev of chatTurn(session, msg)) {
      if (ev.type === "token") process.stdout.write(ev.text ?? "");
      else if (ev.type === "tool_call")
        process.stdout.write(`\n${DIM}  ⚙ ${ev.tool}(${JSON.stringify(ev.args)})${RESET}\n`);
      else if (ev.type === "products")
        process.stdout.write(
          `${DIM}  ▦ ${ev.products?.layout}: ${ev.products?.items.length} cards${RESET}\n`,
        );
      else if (ev.type === "tool_result") {
        const r = ev.result as { count?: number; offer_count?: number; error?: string };
        const summary = r?.error
          ? `error: ${r.error}`
          : `${r?.count ?? r?.offer_count ?? "ok"} results`;
        process.stdout.write(`${DIM}  ↳ ${ev.tool}: ${summary}${RESET}\n`);
      } else if (ev.type === "error") process.stdout.write(`\n[error] ${ev.error}\n`);
    }
    process.stdout.write("\n");
  };

  if (oneShot) {
    await ask(oneShot);
    rl.close();
    return;
  }

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const msg = await rl.question(`\n${CYAN}you${RESET} `);
    if (!msg.trim()) continue;
    await ask(msg);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
