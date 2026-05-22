import type { VercelRequest, VercelResponse } from "@vercel/node";
import { researchTopic } from "../src/research.ts";
import type { ResearchInput } from "../src/types.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Method not allowed" });
  try {
    const input: ResearchInput = req.body;
    const findings = await researchTopic(input);
    res.json({ ok: true, findings });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
}
