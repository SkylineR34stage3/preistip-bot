import { config } from "../config.js";

export class SoluteError extends Error {
  constructor(public status: number, public body: string, url: string) {
    super(`Solute API ${status} for ${url}: ${body.slice(0, 300)}`);
    this.name = "SoluteError";
  }
}

type QueryValue = string | number | boolean | undefined | null | Array<string | number>;

function buildQuery(params: Record<string, QueryValue>): string {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      // solute expects repeated/comma forms depending on param; comma is accepted for sort/document_types
      usp.append(key, value.join(","));
    } else {
      usp.append(key, String(value));
    }
  }
  const qs = usp.toString();
  return qs ? `?${qs}` : "";
}

/** Low-level GET against the solute API. Returns parsed JSON. */
export async function soluteGet<T>(
  path: string,
  params: Record<string, QueryValue> = {},
): Promise<T> {
  const url = `${config.solute.baseUrl}${path}${buildQuery(params)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      accept: "application/json",
      Authorization: config.solute.auth,
    },
  });
  const text = await res.text();
  if (!res.ok) throw new SoluteError(res.status, text, url);
  return JSON.parse(text) as T;
}
