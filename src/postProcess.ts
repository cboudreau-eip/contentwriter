import type { OutlineSection } from "./types.ts";

// ────────────────────────────────────────────────────────────────────────────
// Generic text helpers (ported verbatim from server/routers.ts)
// ────────────────────────────────────────────────────────────────────────────

export function stripMarkdownFences(content: string): string {
  let stripped = content.replace(/^```(?:json|html|markdown|md)?\s*\n?/i, "");
  stripped = stripped.replace(/\n?```\s*$/i, "");
  return stripped.trim();
}

export function extractJSON(raw: string): any {
  const stripped = stripMarkdownFences(raw);
  try {
    return JSON.parse(stripped);
  } catch {}

  const arrayMatch = raw.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]);
    } catch {}
  }

  const objectMatch = raw.match(/\{\s*"[\s\S]*\}/);
  if (objectMatch) {
    try {
      return JSON.parse(objectMatch[0]);
    } catch {}
  }

  const firstBracket = raw.indexOf("[");
  const firstBrace = raw.indexOf("{");
  const start =
    firstBracket >= 0 && (firstBrace < 0 || firstBracket < firstBrace) ? firstBracket : firstBrace;
  if (start >= 0) {
    const isArray = raw[start] === "[";
    const lastClose = isArray ? raw.lastIndexOf("]") : raw.lastIndexOf("}");
    if (lastClose > start) {
      try {
        return JSON.parse(raw.slice(start, lastClose + 1));
      } catch {}
    }
  }

  return null;
}

function splitSentences(text: string): string[] {
  const abbrevPattern = /(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Inc|Ltd|Corp|vs|etc|e\.g|i\.e|U\.S|U\.K)$/i;
  const raw = text.match(/[^.!?]*[.!?]+[\s]*/g) || [text];

  const sentences: string[] = [];
  let buffer = "";
  for (const frag of raw) {
    buffer += frag;
    const trimmed = buffer.trim();
    const beforePeriod = trimmed.replace(/[.!?]+$/, "");
    if (abbrevPattern.test(beforePeriod) && frag !== raw[raw.length - 1]) continue;
    sentences.push(buffer.trim());
    buffer = "";
  }
  if (buffer.trim()) sentences.push(buffer.trim());
  return sentences.filter((s) => s.length > 0);
}

export function stripEmDashes(content: string): string {
  let result = content.replace(/\s*—\s*(<\/|\n|$)/g, "$1");
  result = result.replace(/(\w)\s*—\s*(\w)/g, "$1, $2");
  result = result.replace(/—/g, "");
  return result;
}

export function stripShortAnswerPrefix(content: string): string {
  let result = content.replace(/<p>\s*(?:<strong>)?Short Answer:?(?:<\/strong>)?\s*/gi, "<p>");
  result = result.replace(/<strong>Short Answer:?<\/strong>\s*/gi, "");
  result = result.replace(/^Short Answer:?\s*/gim, "");
  return result;
}

export function stripTargetBlank(content: string): string {
  let result = content.replace(/\s*target="_blank"/gi, "");
  result = result.replace(/\s*target='_blank'/gi, "");
  result = result.replace(/\s*rel="noopener noreferrer"/gi, "");
  result = result.replace(/\s*rel='noopener noreferrer'/gi, "");
  return result;
}

export function fixBrokenAnchors(content: string): string {
  let fixed = content.replace(/href="([^"]*)"/gi, (_m, url: string) => {
    return `href="${url.replace(/\s+/g, "")}"`;
  });

  fixed = fixed.replace(/href="([^"]*)<\/p>\s*<p>([^"]*)"/gi, (_m, before: string, after: string) => {
    return `href="${before}${after}"`;
  });
  fixed = fixed.replace(/href="([^"]*)\n([^"]*)"/gi, (_m, before: string, after: string) => {
    return `href="${before}${after}"`;
  });

  fixed = fixed.replace(/\n<p>([a-z][^<>\s]*\/">)([\s\S]*?)<\/p>/g, (_m, _frag, rest) => {
    return `\n<p>${rest}</p>`;
  });

  return fixed;
}

export function wrapBareTextInPTags(content: string): string {
  const lines = content.split(/\n/);
  const result: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (
      /^<(h[1-6]|p|ul|ol|li|table|thead|tbody|tr|td|th|div|blockquote|hr|br|figure|figcaption|section|article|nav|header|footer|pre|code|img|a\s)/i.test(
        trimmed,
      )
    ) {
      result.push(trimmed);
    } else if (
      /^<\/(h[1-6]|p|ul|ol|li|table|thead|tbody|tr|td|th|div|blockquote|pre|code|section|article|nav|header|footer|figure|figcaption)>/i.test(
        trimmed,
      )
    ) {
      result.push(trimmed);
    } else {
      result.push(`<p>${trimmed}</p>`);
    }
  }
  return result.join("\n");
}

export function splitLongParagraphs(content: string, maxSentences: number, format: string): string {
  if (format === "plaintext") {
    const blocks = content.split(/\n\n+/);
    const result: string[] = [];
    for (const block of blocks) {
      const trimmed = block.trim();
      if (
        !trimmed ||
        trimmed.startsWith("#") ||
        trimmed.startsWith("-") ||
        trimmed.startsWith("*") ||
        /^\d+\./.test(trimmed)
      ) {
        result.push(block);
        continue;
      }
      const sentences = splitSentences(trimmed);
      if (sentences.length <= maxSentences) {
        result.push(block);
        continue;
      }
      for (let i = 0; i < sentences.length; i += maxSentences) {
        result.push(sentences.slice(i, i + maxSentences).join(" "));
      }
    }
    return result.join("\n\n");
  }

  return content.replace(/<p>([\s\S]*?)<\/p>/gi, (match, inner: string) => {
    const text = inner.trim();
    if (
      !text ||
      text.includes("<ul") ||
      text.includes("<ol") ||
      text.includes("<table") ||
      text.includes("<h")
    ) {
      return match;
    }
    const sentences = splitSentences(text);
    if (sentences.length <= maxSentences) return match;
    const chunks: string[] = [];
    for (let i = 0; i < sentences.length; i += maxSentences) {
      chunks.push(`<p>${sentences.slice(i, i + maxSentences).join(" ")}</p>`);
    }
    return chunks.join("\n");
  });
}

// ────────────────────────────────────────────────────────────────────────────
// Background colors (ported from server/applyBackgroundColors.ts)
// ────────────────────────────────────────────────────────────────────────────

interface SectionColorMap {
  heading: string;
  level: "h2" | "h3";
  backgroundColor: string;
}

function collectColoredSections(sections: OutlineSection[]): SectionColorMap[] {
  const result: SectionColorMap[] = [];
  for (const section of sections) {
    if (section.backgroundColor) {
      result.push({
        heading: section.heading,
        level: section.type === "h3" ? "h3" : "h2",
        backgroundColor: section.backgroundColor,
      });
    }
    if (section.subSections) {
      for (const sub of section.subSections) {
        if (sub.backgroundColor) {
          result.push({
            heading: sub.heading,
            level: "h3",
            backgroundColor: sub.backgroundColor,
          });
        }
      }
    }
  }
  return result;
}

function normalizeHeading(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function applyBackgroundColors(html: string, sections: OutlineSection[]): string {
  const coloredSections = collectColoredSections(sections);
  if (coloredSections.length === 0) return html;

  let result = html;

  for (const section of coloredSections) {
    const normalizedTarget = normalizeHeading(section.heading);
    const tag = section.level;
    const headingRegex = new RegExp(`(<${tag}[^>]*>)(.*?)(<\\/${tag}>)`, "gi");

    let headingMatch: RegExpExecArray | null;
    let headingStart = -1;
    let headingEnd = -1;

    while ((headingMatch = headingRegex.exec(result)) !== null) {
      const matchedText = normalizeHeading(headingMatch[2]);
      if (matchedText === normalizedTarget) {
        headingStart = headingMatch.index;
        headingEnd = headingMatch.index + headingMatch[0].length;
        break;
      }
    }

    if (headingStart === -1) continue;

    const before = result.substring(Math.max(0, headingStart - 200), headingStart);
    if (/<div[^>]*style="[^"]*background-color[^"]*"[^>]*>\s*$/i.test(before)) continue;

    const afterHeading = result.substring(headingEnd);
    const nextHeadingRegex = new RegExp(`<${tag}[\\s>]`, "i");
    const nextHeadingMatch = nextHeadingRegex.exec(afterHeading);

    const sectionEnd = nextHeadingMatch ? headingEnd + nextHeadingMatch.index : result.length;
    const sectionContent = result.substring(headingStart, sectionEnd).trimEnd();

    const style = `background-color: ${section.backgroundColor}; border-radius: 12px; padding: 24px 28px; margin: 16px 0;`;
    const wrappedSection = `<div style="${style}">\n${sectionContent}\n</div>`;

    result = result.substring(0, headingStart) + wrappedSection + result.substring(sectionEnd);
  }

  return result;
}

// ────────────────────────────────────────────────────────────────────────────
// Template styles (ported from server/applyTemplateStyles.ts)
// ────────────────────────────────────────────────────────────────────────────

const PRO_TIP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#166534" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:8px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;

function wrapProTip(innerContent: string): string {
  return `<div style="background-color: #ECFDF5; border-left: 4px solid #166534; border-radius: 8px; padding: 20px 24px; margin: 20px 0;" data-template="pro-tip">
<p style="margin: 0 0 8px 0; display: flex; align-items: center;">${PRO_TIP_SVG}<strong style="color: #166534; font-size: 1.05em;">Pro Tip</strong></p>
${innerContent}
</div>`;
}

function wrapSummary(innerContent: string): string {
  return `<div style="background-color: #F9FAFB; border-left: 4px solid #6B7280; border-radius: 8px; padding: 20px 24px; margin: 20px 0;" data-template="summary">
<p style="margin: 0 0 12px 0;"><strong style="font-size: 1.1em;">Summary</strong></p>
${innerContent}
</div>`;
}

function splitUseCaseCards(bodyContent: string): {
  intro: string;
  cards: { title: string; body: string }[];
} {
  const strongParagraphRegex = /<p[^>]*>\s*<strong[^>]*>(.*?)<\/strong>\s*<\/p>/gi;
  const matches: { index: number; fullMatch: string; title: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = strongParagraphRegex.exec(bodyContent)) !== null) {
    matches.push({ index: match.index, fullMatch: match[0], title: match[1] });
  }
  if (matches.length === 0) return { intro: bodyContent, cards: [] };

  const intro = bodyContent.substring(0, matches[0].index).trim();
  const cards: { title: string; body: string }[] = [];
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const contentStart = current.index + current.fullMatch.length;
    const contentEnd = i + 1 < matches.length ? matches[i + 1].index : bodyContent.length;
    cards.push({ title: current.title, body: bodyContent.substring(contentStart, contentEnd).trim() });
  }
  return { intro, cards };
}

function wrapUseCases(innerContent: string): string {
  const { intro, cards } = splitUseCaseCards(innerContent);
  if (cards.length === 0) return `<div data-template="use-cases">\n${intro || innerContent}\n</div>`;

  let html = `<div data-template="use-cases">\n`;
  if (intro) html += `${intro}\n`;
  for (const card of cards) {
    html += `<div style="background-color: #F8FAFC; border-left: 4px solid #334155; border-radius: 8px; padding: 16px 20px; margin: 12px 0;">
<p style="margin: 0 0 4px 0;"><strong style="color: #1E293B; font-size: 1.05em;">${card.title}</strong></p>
${card.body}
</div>\n`;
  }
  html += `</div>`;
  return html;
}

const COVERAGE_DOC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:10px;flex-shrink:0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`;
const COVERAGE_CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:6px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;
const COVERAGE_X_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:6px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
const COVERAGE_DOLLAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-right:8px;flex-shrink:0;"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`;

function parseCoverageCardContent(bodyContent: string): {
  summary: string;
  covers: string[];
  doesNotCover: string[];
  costNote: string;
} {
  const summary: string[] = [];
  const covers: string[] = [];
  const doesNotCover: string[] = [];
  let costNote = "";
  let currentList: "covers" | "doesNotCover" | null = null;

  const parts = bodyContent.split(/(?=<(?:p|ul|ol|h3|li)[\s>])/i).filter((p) => p.trim());

  for (const part of parts) {
    const stripped = part.replace(/<[^>]*>/g, "").trim();
    if (!stripped) continue;

    if (/<h3[^>]*>/i.test(part) && /what\s+it\s+covers/i.test(stripped)) {
      currentList = "covers";
      continue;
    }
    if (/<h3[^>]*>/i.test(part) && /what\s+it\s+(doesn.?t|does\s+not)\s+cover/i.test(stripped)) {
      currentList = "doesNotCover";
      continue;
    }
    if (/^\s*<p[^>]*>/i.test(part) && /^\$?\s*cost/i.test(stripped)) {
      costNote = stripped;
      continue;
    }

    if (/<li[^>]*>/i.test(part)) {
      const items = part.match(/<li[^>]*>(.*?)<\/li>/gi) || [];
      for (const item of items) {
        const text = item.replace(/<[^>]*>/g, "").trim();
        if (!text) continue;
        if (currentList === "covers") covers.push(text);
        else if (currentList === "doesNotCover") doesNotCover.push(text);
      }
      continue;
    }

    if (currentList && /<p[^>]*>/i.test(part)) {
      const text = stripped;
      if (currentList === "covers") covers.push(text);
      else doesNotCover.push(text);
      continue;
    }

    if (!currentList) summary.push(stripped);
  }

  return { summary: summary.join(" "), covers, doesNotCover, costNote };
}

function wrapCoverageCard(innerContent: string, headingText: string): string {
  const cleanHeading = headingText.replace(/<[^>]*>/g, "").trim();
  const { summary, covers, doesNotCover, costNote } = parseCoverageCardContent(innerContent);

  let html = `<div style="border-radius: 12px; overflow: hidden; margin: 24px 0; box-shadow: 0 2px 8px rgba(0,0,0,0.08);" data-template="coverage-card">`;
  html += `\n<div style="background: linear-gradient(135deg, #3B82F6, #2563EB); padding: 16px 24px; display: flex; align-items: center;">`;
  html += `${COVERAGE_DOC_SVG}<strong style="color: white; font-size: 1.15em;">${cleanHeading}</strong>`;
  html += `</div>`;
  html += `\n<div style="padding: 24px 28px; background: white;">`;

  if (summary) {
    html += `\n<p style="margin: 0 0 20px 0; color: #374151; line-height: 1.6;">${summary}</p>`;
  }

  if (covers.length > 0 || doesNotCover.length > 0) {
    html += `\n<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 20px;">`;
    html += `\n<div>`;
    html += `\n<p style="margin: 0 0 12px 0; display: flex; align-items: center;">${COVERAGE_CHECK_SVG}<strong style="color: #374151;">What It Covers</strong></p>`;
    for (const item of covers) {
      html += `\n<p style="margin: 0 0 8px 0; padding-left: 4px; color: #374151; line-height: 1.5; display: flex; align-items: flex-start;"><span style="color: #16A34A; margin-right: 8px; font-size: 1.2em; line-height: 1;">&#8226;</span>${item}</p>`;
    }
    html += `\n</div>`;
    html += `\n<div>`;
    html += `\n<p style="margin: 0 0 12px 0; display: flex; align-items: center;">${COVERAGE_X_SVG}<strong style="color: #374151;">What It Doesn't Cover</strong></p>`;
    for (const item of doesNotCover) {
      html += `\n<p style="margin: 0 0 8px 0; padding-left: 4px; color: #374151; line-height: 1.5; display: flex; align-items: flex-start;"><span style="color: #DC2626; margin-right: 8px; font-size: 1.2em; line-height: 1;">&#8226;</span>${item}</p>`;
    }
    html += `\n</div>`;
    html += `\n</div>`;
  }

  if (costNote) {
    html += `\n<div style="background-color: #EFF6FF; border-radius: 8px; padding: 14px 20px; margin-top: 4px; display: flex; align-items: flex-start;">`;
    html += `${COVERAGE_DOLLAR_SVG}<p style="margin: 0; color: #1E40AF; line-height: 1.5;"><strong style="color: #1E40AF;">Cost:</strong> ${costNote.replace(/^\$?\s*cost:?\s*/i, "")}</p>`;
    html += `</div>`;
  }

  html += `\n</div>`;
  html += `\n</div>`;
  return html;
}

const HEADING_ALIASES: Record<string, string[]> = {
  summary: [
    "summary",
    "conclusion",
    "final thoughts",
    "in summary",
    "wrapping up",
    "key takeaways summary",
    "to sum up",
    "article summary",
  ],
  "pro-tip": ["pro tip", "expert tip", "quick tip", "insider tip", "bonus tip", "helpful tip"],
  "use-cases": [
    "use cases",
    "common scenarios",
    "who this applies to",
    "when to use this",
    "common use cases",
    "typical scenarios",
    "who should consider this",
    "who benefits",
    "scenarios",
  ],
  "coverage-card": [
    "coverage",
    "what it covers",
    "coverage overview",
    "plan coverage",
    "benefits coverage",
    "coverage details",
    "hospital insurance",
    "medical insurance",
  ],
};

interface TemplateSectionInfo {
  heading: string;
  level: "h2" | "h3";
  templateType: "pro-tip" | "summary" | "use-cases" | "coverage-card";
  outlineIndex: number;
}

interface HeadingInfo {
  start: number;
  end: number;
  text: string;
  index: number;
}

interface ReplacementPlan {
  actualStart: number;
  actualEnd: number;
  replacement: string;
}

function collectTemplateSections(sections: OutlineSection[]): TemplateSectionInfo[] {
  const result: TemplateSectionInfo[] = [];
  let h2Index = 0;
  for (const section of sections) {
    if (section.templateType) {
      result.push({
        heading: section.heading,
        level: section.type === "h3" ? "h3" : "h2",
        templateType: section.templateType,
        outlineIndex: section.type === "h3" ? 0 : h2Index,
      });
    }
    if (section.subSections) {
      let h3Index = 0;
      for (const sub of section.subSections) {
        if (sub.templateType) {
          result.push({
            heading: sub.heading,
            level: "h3",
            templateType: sub.templateType,
            outlineIndex: h3Index,
          });
        }
        h3Index++;
      }
    }
    if (section.type !== "h3") h2Index++;
  }
  return result;
}

function headingMatchesAlias(matchedText: string, templateType: string): boolean {
  const normalizedMatched = normalizeHeading(matchedText);
  const aliases = HEADING_ALIASES[templateType];
  if (aliases) {
    for (const alias of aliases) {
      if (normalizedMatched === alias) return true;
    }
  }
  return false;
}

function findAllHeadings(html: string, tag: string): HeadingInfo[] {
  const regex = new RegExp(`(<${tag}[^>]*>)(.*?)(<\\/${tag}>)`, "gi");
  const headings: HeadingInfo[] = [];
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(html)) !== null) {
    headings.push({
      start: match.index,
      end: match.index + match[0].length,
      text: match[2],
      index: idx,
    });
    idx++;
  }
  return headings;
}

export function applyTemplateStyles(html: string, sections: OutlineSection[]): string {
  const templateSections = collectTemplateSections(sections);
  if (templateSections.length === 0) return html;

  const headingsByLevel: Record<string, HeadingInfo[]> = {};
  for (const section of templateSections) {
    if (!headingsByLevel[section.level]) {
      headingsByLevel[section.level] = findAllHeadings(html, section.level);
    }
  }

  const claimedIndices: Record<string, Set<number>> = {};
  const replacements: ReplacementPlan[] = [];

  for (const section of templateSections) {
    const tag = section.level;
    const allHeadings = headingsByLevel[tag] || [];
    if (!claimedIndices[tag]) claimedIndices[tag] = new Set<number>();
    const claimed = claimedIndices[tag];

    let matchedHeading: HeadingInfo | null = null;

    const normalizedTarget = normalizeHeading(section.heading);
    for (const h of allHeadings) {
      if (claimed.has(h.index)) continue;
      if (normalizeHeading(h.text) === normalizedTarget) {
        matchedHeading = h;
        break;
      }
    }

    if (!matchedHeading) {
      for (const h of allHeadings) {
        if (claimed.has(h.index)) continue;
        if (headingMatchesAlias(h.text, section.templateType)) {
          matchedHeading = h;
          break;
        }
      }
    }

    if (!matchedHeading) {
      const targetIndex = section.outlineIndex;
      if (targetIndex < allHeadings.length) {
        const target = allHeadings[targetIndex];
        if (target && !claimed.has(target.index)) matchedHeading = target;
      }
    }

    if (!matchedHeading) continue;
    claimed.add(matchedHeading.index);

    const headingStart = matchedHeading.start;
    const headingEnd = matchedHeading.end;

    const before = html.substring(Math.max(0, headingStart - 300), headingStart);
    if (before.includes(`data-template="${section.templateType}"`)) continue;

    const afterHeading = html.substring(headingEnd);
    const nextHeadingRegex = new RegExp(`<${tag}[\\s>]`, "i");
    const nextHeadingMatch = nextHeadingRegex.exec(afterHeading);
    const sectionEnd = nextHeadingMatch ? headingEnd + nextHeadingMatch.index : html.length;

    const beforeSection = html.substring(Math.max(0, headingStart - 200), headingStart);
    const bgDivMatch = beforeSection.match(/<div[^>]*style="[^"]*background-color[^"]*"[^>]*>\s*$/i);

    let actualStart = headingStart;
    let actualEnd = sectionEnd;
    if (bgDivMatch) {
      actualStart = headingStart - bgDivMatch[0].length;
      const afterSection = html.substring(sectionEnd);
      const closingDivMatch = afterSection.match(/^\s*<\/div>/i);
      if (closingDivMatch) actualEnd = sectionEnd + closingDivMatch[0].length;
    }

    const bodyContent = html.substring(headingEnd, sectionEnd).trim();

    let wrappedSection: string;
    if (section.templateType === "pro-tip") wrappedSection = wrapProTip(bodyContent);
    else if (section.templateType === "summary") wrappedSection = wrapSummary(bodyContent);
    else if (section.templateType === "use-cases") wrappedSection = wrapUseCases(bodyContent);
    else if (section.templateType === "coverage-card")
      wrappedSection = wrapCoverageCard(bodyContent, matchedHeading.text);
    else continue;

    replacements.push({ actualStart, actualEnd, replacement: wrappedSection });
  }

  replacements.sort((a, b) => b.actualStart - a.actualStart);

  let result = html;
  for (const r of replacements) {
    result = result.substring(0, r.actualStart) + r.replacement + result.substring(r.actualEnd);
  }
  return result;
}
