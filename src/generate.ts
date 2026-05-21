import { callClaude } from "./claude.ts";
import { buildArticlePrompt, buildMetaPrompt } from "./prompt.ts";
import {
  applyBackgroundColors,
  applyTemplateStyles,
  extractJSON,
  fixBrokenAnchors,
  splitLongParagraphs,
  stripEmDashes,
  stripMarkdownFences,
  stripShortAnswerPrefix,
  stripTargetBlank,
  wrapBareTextInPTags,
} from "./postProcess.ts";
import type { GenerateInput, GenerateOutput } from "./types.ts";

/**
 * Full article generation pipeline — faithful port of the original
 * articles.generate mutation (server/routers.ts:2414-3030).
 *
 * Pipeline:
 *   1. Build the system + user prompt
 *   2. Call Claude
 *   3. Strip markdown fences
 *   4. Fix broken anchors (HTML only)
 *   5. Wrap bare text in <p> tags (HTML only)
 *   6. Split long paragraphs by sentence-style budget
 *   7. Apply background colors from outline metadata (HTML only)
 *   8. Apply template styles (pro-tip, summary, use-cases, coverage-card)
 *   9. Scrub banned phrases (regex)
 *  10. Enforce link-count cap by unwrapping excess <a> tags
 *  11. Strip em dashes, "Short Answer:" prefixes, target="_blank"
 *  12. Generate meta title/description (second Claude call)
 */
export async function generateArticle(input: GenerateInput): Promise<GenerateOutput> {
  const outputFormat = input.outputFormat ?? "html";
  const isHtml = outputFormat === "html";
  const maxSentences =
    input.brandVoice?.sentenceStyle === "short"
      ? 3
      : input.brandVoice?.sentenceStyle === "detailed"
      ? 6
      : 5;

  const { system, user, totalLinkLimit } = buildArticlePrompt(input);

  console.log(`[generate] system prompt: ${system.length} chars`);
  console.log(`[generate] calling Claude (model=${input.model ?? "default"})…`);

  const articleResponse = await callClaude({
    system,
    user,
    model: input.model,
    maxTokens: input.maxTokens,
  });

  // ── Post-processing pipeline ──
  const raw = stripMarkdownFences(articleResponse.text);
  const fixed = isHtml ? fixBrokenAnchors(raw) : raw;
  const wrapped = isHtml ? wrapBareTextInPTags(fixed) : fixed;
  const split = splitLongParagraphs(wrapped, maxSentences, outputFormat);
  const bgColored = isHtml ? applyBackgroundColors(split, input.outline.sections) : split;
  let articleContent = isHtml ? applyTemplateStyles(bgColored, input.outline.sections) : bgColored;

  // Banned phrase scrub
  if (input.bannedPhrases?.length) {
    for (const phrase of input.bannedPhrases) {
      if (phrase.trim()) {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        articleContent = articleContent.replace(new RegExp(escaped, "gi"), "");
      }
    }
    articleContent = articleContent.replace(/<p>\s*<\/p>/g, "").replace(/\s{3,}/g, " ").trim();
  }

  // Link count enforcement — unwrap excess <a> tags (keep anchor text, drop tag)
  const linkMatches = articleContent.match(/<a\s[^>]*>/gi);
  const actualLinkCount = linkMatches ? linkMatches.length : 0;
  if (actualLinkCount > totalLinkLimit) {
    console.warn(
      `[generate] LLM inserted ${actualLinkCount} links but limit is ${totalLinkLimit}. Stripping excess.`,
    );
    let linksKept = 0;
    articleContent = articleContent.replace(/<a\s([^>]*)>([\/\s\S]*?)<\/a>/gi, (match, _attrs, innerText) => {
      if (linksKept < totalLinkLimit) {
        linksKept++;
        return match;
      }
      return innerText;
    });
  }

  articleContent = stripEmDashes(articleContent);
  articleContent = stripShortAnswerPrefix(articleContent);
  articleContent = stripTargetBlank(articleContent);

  const wordCount = articleContent.replace(/<[^>]*>/g, "").split(/\s+/).filter(Boolean).length;

  // ── Meta title + description ──
  const targetKeyword = input.outline.keyword ?? input.outline.title;
  const metaPrompt = buildMetaPrompt(input.outline.title, targetKeyword, articleContent.substring(0, 500));

  console.log(`[generate] calling Claude for meta title/description…`);
  const metaResponse = await callClaude({
    system: metaPrompt.system,
    user: metaPrompt.user,
    model: input.model,
    maxTokens: 512,
    jsonSchemaHint: metaPrompt.schema,
  });

  let metaTitle = input.outline.title;
  let metaDescription = "";
  const meta = extractJSON(metaResponse.text);
  if (meta) {
    metaTitle = meta.metaTitle || input.outline.title;
    metaDescription = meta.metaDescription || "";
  }

  return {
    title: input.outline.title,
    content: articleContent,
    metaTitle,
    metaDescription,
    wordCount,
    model: articleResponse.model,
    usage: {
      inputTokens: articleResponse.usage.inputTokens + metaResponse.usage.inputTokens,
      outputTokens: articleResponse.usage.outputTokens + metaResponse.usage.outputTokens,
    },
  };
}
