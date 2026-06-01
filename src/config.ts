import "dotenv/config";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  openai: {
    apiKey: required("OPENAI_API_KEY"),
    model: process.env.OPENAI_MODEL ?? "gpt-5.5",
  },
  solute: {
    baseUrl: process.env.SOLUTE_BASE_URL ?? "https://api.solutenetwork.com/content/v3",
    auth: required("SOLUTE_AUTH"),
  },
} as const;
