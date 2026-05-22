import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateOutline } from "../src/outline.ts";
import type { OutlineGenerateInput } from "../src/types.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const input: OutlineGenerateInput = req.body;
    const outline = await generateOutline(input);
    res.json({ ok: true, outline });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
}
