import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { generateArticle } from "./generate.ts";
import type { GenerateInput } from "./types.ts";

function usage(): never {
  console.error(`Usage: pnpm generate <input.json> [output-dir]

  <input.json>   Path to a JSON file matching the GenerateInput shape.
                 See examples/sample-input.json for the full schema.
  [output-dir]   Directory to write outputs to (default: ./output)

Environment:
  ANTHROPIC_API_KEY   Required.

Outputs (named after the input file's basename):
  <name>.html         The generated article body
  <name>.meta.json    { title, metaTitle, metaDescription, wordCount, model, usage }
  <name>.system.txt   The exact system prompt that was sent (for inspection)
`);
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 1) usage();

  const inputPath = args[0];
  const outputDir = args[1] ?? "output";

  if (!existsSync(inputPath)) {
    console.error(`Input file not found: ${inputPath}`);
    process.exit(1);
  }

  const raw = readFileSync(inputPath, "utf8");
  let input: GenerateInput;
  try {
    input = JSON.parse(raw);
  } catch (err) {
    console.error(`Failed to parse ${inputPath} as JSON:`, err);
    process.exit(1);
  }

  if (!input.outline?.sections?.length) {
    console.error("Input must have an outline with at least one section.");
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });
  const baseName = basename(inputPath).replace(/\.json$/i, "");

  const start = Date.now();
  const result = await generateArticle(input);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);

  // Also save the exact system prompt for inspection
  const { buildArticlePrompt } = await import("./prompt.ts");
  const { system } = buildArticlePrompt(input);

  const htmlPath = join(outputDir, `${baseName}.html`);
  const metaPath = join(outputDir, `${baseName}.meta.json`);
  const systemPath = join(outputDir, `${baseName}.system.txt`);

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
  console.log("");
  console.log(`  → ${htmlPath}`);
  console.log(`  → ${metaPath}`);
  console.log(`  → ${systemPath}`);
}

main().catch((err) => {
  console.error("Generation failed:", err);
  process.exit(1);
});
