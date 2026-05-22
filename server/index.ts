import express from "express";
import cors from "cors";
import { generateOutline } from "../src/outline.ts";
import { generateArticle } from "../src/generate.ts";
import { researchTopic } from "../src/research.ts";
import type { OutlineGenerateInput, GenerateInput, ResearchInput } from "../src/types.ts";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.post("/api/outline", async (req, res) => {
  try {
    const input: OutlineGenerateInput = req.body;
    const outline = await generateOutline(input);
    res.json({ ok: true, outline });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
});

app.post("/api/generate", async (req, res) => {
  try {
    const input: GenerateInput = req.body;
    const result = await generateArticle(input);
    res.json({ ok: true, result });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
});

app.post("/api/research", async (req, res) => {
  try {
    const input: ResearchInput = req.body;
    const findings = await researchTopic(input);
    res.json({ ok: true, findings });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: msg });
  }
});

const PORT = process.env.PORT ?? 3001;
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
