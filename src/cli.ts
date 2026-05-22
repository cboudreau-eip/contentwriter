import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { generateArticle } from "./generate.ts";
import { generateOutline } from "./outline.ts";
import { researchTopic } from "./research.ts";
import { buildArticlePrompt } from "./prompt.ts";
import type {
  GenerateInput,
  Outline,
  OutlineGenerateInput,
  ResearchFindings,
  ResearchInput,
} from "./types.ts";

function usage(): never {
  console.error(`Usage:
  pnpm cli research  <config.json> [output-dir]
  pnpm cli outline   <config.json> [output-dir]
  pnpm cli generate  <input.json>  [output-dir]
  pnpm cli pipeline  <config.json> [output-dir]

Subcommands:
  research   Run topic research only. Reads ResearchInput.
             Writes <name>.research.json.

  outline    Generate an outline from a seed keyword. Reads OutlineGenerateInput.
             Writes <name>.outline.json.

  generate   Generate an article from a fully-formed outline.
             Reads GenerateInput (outline + brand voice + ICP + ...).
             Writes <name>.html, <name>.meta.json, <name>.system.txt.

  pipeline   Run research → outline → article end-to-end from a single config.
             Reads PipelineConfig (keyword + brand voice + ICP + ...).
             Writes all artifacts.

Environment:
  ANTHROPIC_API_KEY   Required.
`);
  process.exit(1);
}

interface PipelineConfig extends OutlineGenerateInput {
  /** Set true to run a research step first and feed it into the outline. */
  runResearch?: boolean;
  /** Optional override for the research step. */
  researchInput?: Partial<ResearchInput>;
  /** Any additional GenerateInput overrides for the article step. */
  generateOverrides?: Partial<GenerateInput>;
  /** Banned phrases for the article writer. */
  bannedPhrases?: string[];
}

function readJSON<T>(path: string): T {
  if (!existsSync(path)) {
    console.error(`Input file not found: ${path}`);
    process.exit(1);
  }
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch (err) {
    console.error(`Failed to parse ${path} as JSON:`, err);
    process.exit(1);
  }
}

function ensureDir(dir: string) {
  mkdirSync(dir, { recursive: true });
}

function totalWordBudget(outline: Outline): number {
  let total = 0;
  for (const s of outline.sections) {
    if (typeof s.wordCount === "number") total += s.wordCount;
    if (s.subSections) for (const sub of s.subSections) {
      if (typeof sub.wordCount === "number") total += sub.wordCount;
    }
  }
  return total;
}

async function cmdResearch(args: string[]) {
  if (!args[0]) usage();
  const input = readJSON<ResearchInput>(args[0]);
  const outputDir = args[1] ?? "output";
  ensureDir(outputDir);
  const name = basename(args[0]).replace(/\.json$/i, "");

  const start = Date.now();
  const findings = await researchTopic(input);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  const outPath = join(outputDir, `${name}.research.json`);
  writeFileSync(outPath, JSON.stringify(findings, null, 2), "utf8");

  console.log("");
  console.log(`✓ Research complete in ${elapsed}s`);
  console.log(`  Statistics:    ${findings.statistics.length}`);
  console.log(`  Sources:       ${findings.authoritativeSources.length}`);
  console.log(`  Experts:       ${findings.experts.length}`);
  console.log(`  Questions:     ${findings.commonQuestions.length}`);
  console.log(`  Takeaways:     ${findings.keyTakeaways.length}`);
  console.log(`  → ${outPath}`);
}

async function cmdOutline(args: string[]) {
  if (!args[0]) usage();
  const input = readJSON<OutlineGenerateInput>(args[0]);
  const outputDir = args[1] ?? "output";
  ensureDir(outputDir);
  const name = basename(args[0]).replace(/\.json$/i, "");

  const start = Date.now();
  const outline = await generateOutline(input);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  const outPath = join(outputDir, `${name}.outline.json`);
  writeFileSync(outPath, JSON.stringify(outline, null, 2), "utf8");

  const budget = totalWordBudget(outline);
  const target = input.targetWordCount ?? 2000;

  console.log("");
  console.log(`✓ Outline generated in ${elapsed}s`);
  console.log(`  Title:         ${outline.title}`);
  console.log(`  Sections:      ${outline.sections.length}`);
  console.log(`  Word budget:   ${budget} (target was ${target}, delta ${budget - target >= 0 ? "+" : ""}${budget - target})`);
  console.log(`  → ${outPath}`);
}

async function cmdGenerate(args: string[]) {
  if (!args[0]) usage();
  const input = readJSON<GenerateInput>(args[0]);
  const outputDir = args[1] ?? "output";
  ensureDir(outputDir);

  if (!input.outline?.sections?.length) {
    console.error("Input must have an outline with at least one section.");
    process.exit(1);
  }

  const name = basename(args[0]).replace(/\.json$/i, "");
  const start = Date.now();
  const result = await generateArticle(input);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  const { system } = buildArticlePrompt(input);

  const htmlPath = join(outputDir, `${name}.html`);
  const metaPath = join(outputDir, `${name}.meta.json`);
  const systemPath = join(outputDir, `${name}.system.txt`);

  writeFileSync(htmlPath, result.content, "utf8");
  writeFileSync(
    metaPath,
    JSON.stringify(
      {
        title: result.title,
        metaTitle: result.metaTitle,
        metaDescription: result.metaDescription,
        wordCount: result.wordCount,
        model: result.model,
        usage: result.usage,
        elapsedSeconds: Number(elapsed),
      },
      null,
      2,
    ),
    "utf8",
  );
  writeFileSync(systemPath, system, "utf8");

  console.log("");
  console.log(`✓ Article generated in ${elapsed}s`);
  console.log(`  Title:        ${result.title}`);
  console.log(`  Word count:   ${result.wordCount}`);
  console.log(`  Model:        ${result.model}`);
  console.log(`  Tokens:       ${result.usage.inputTokens} in / ${result.usage.outputTokens} out`);
  console.log(`  Meta title:   ${result.metaTitle}`);
  console.log(`  Meta desc:    ${result.metaDescription}`);
  console.log(`  → ${htmlPath}`);
  console.log(`  → ${metaPath}`);
  console.log(`  → ${systemPath}`);
}

async function cmdPipeline(args: string[]) {
  if (!args[0]) usage();
  const config = readJSON<PipelineConfig>(args[0]);
  const outputDir = args[1] ?? "output";
  ensureDir(outputDir);
  const name = basename(args[0]).replace(/\.json$/i, "");

  // ── Step 1: Research (optional) ──
  let research: ResearchFindings | undefined = config.research;
  if (!research && config.runResearch) {
    const researchInput: ResearchInput = {
      topic: config.researchInput?.topic ?? config.keyword,
      keyword: config.researchInput?.keyword ?? config.keyword,
      niche: config.researchInput?.niche,
      referenceDoc: config.researchInput?.referenceDoc ?? config.referenceDoc,
      model: config.researchInput?.model ?? config.model,
    };
    research = await researchTopic(researchInput);
    writeFileSync(
      join(outputDir, `${name}.research.json`),
      JSON.stringify(research, null, 2),
      "utf8",
    );
    console.log(`  → ${join(outputDir, `${name}.research.json`)}`);
  }

  // ── Step 2: Outline ──
  const outline = await generateOutline({ ...config, research });
  writeFileSync(join(outputDir, `${name}.outline.json`), JSON.stringify(outline, null, 2), "utf8");
  console.log(`  → ${join(outputDir, `${name}.outline.json`)}`);

  // ── Step 3: Article ──
  const genInput: GenerateInput = {
    outline,
    targetWordCount: config.targetWordCount,
    tone: config.tone,
    outputFormat: config.outputFormat,
    additionalInstructions: config.additionalInstructions,
    targetLocation: config.targetLocation,
    targetAudience: config.targetAudience,
    manualLinks: config.manualLinks,
    sitePageUrls: config.sitePageUrls,
    autoLinkCount: config.autoLinkCount,
    secondaryKeywords: config.secondaryKeywords,
    brandVoice: config.brandVoice,
    icp: config.icp,
    referenceDoc: config.referenceDoc,
    bannedPhrases: config.bannedPhrases,
    model: config.model,
    ...config.generateOverrides,
  };

  const start = Date.now();
  const result = await generateArticle(genInput);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  const { system } = buildArticlePrompt(genInput);

  writeFileSync(join(outputDir, `${name}.html`), result.content, "utf8");
  writeFileSync(
    join(outputDir, `${name}.meta.json`),
    JSON.stringify(
      {
        title: result.title,
        metaTitle: result.metaTitle,
        metaDescription: result.metaDescription,
        wordCount: result.wordCount,
        model: result.model,
        usage: result.usage,
        elapsedSeconds: Number(elapsed),
      },
      null,
      2,
    ),
    "utf8",
  );
  writeFileSync(join(outputDir, `${name}.system.txt`), system, "utf8");

  console.log("");
  console.log(`✓ Pipeline complete in ${elapsed}s (article step)`);
  console.log(`  Title:        ${result.title}`);
  console.log(`  Word count:   ${result.wordCount} (target ${config.targetWordCount ?? 2000})`);
  console.log(`  Model:        ${result.model}`);
  console.log(`  Tokens:       ${result.usage.inputTokens} in / ${result.usage.outputTokens} out`);
  console.log(`  → ${join(outputDir, `${name}.html`)}`);
  console.log(`  → ${join(outputDir, `${name}.meta.json`)}`);
  console.log(`  → ${join(outputDir, `${name}.system.txt`)}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 1) usage();

  const cmd = args[0];
  const rest = args.slice(1);

  switch (cmd) {
    case "research":
      await cmdResearch(rest);
      break;
    case "outline":
      await cmdOutline(rest);
      break;
    case "generate":
      await cmdGenerate(rest);
      break;
    case "pipeline":
      await cmdPipeline(rest);
      break;
    default:
      usage();
  }
}

main().catch((err) => {
  console.error("Command failed:", err);
  process.exit(1);
});
