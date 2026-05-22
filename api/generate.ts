import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateArticle } from "../src/generate.ts";
import type { GenerateInput } from "../src/types.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const input: GenerateInput = req.body;
    const result = await generateArticle(input);
    res.json({ ok: true, result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
}
