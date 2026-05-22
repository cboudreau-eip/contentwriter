import { callClaude } from "./claude.ts";
import { extractJSON } from "./postProcess.ts";
import { buildResearchSection } from "./research.ts";
import type {
  BrandVoice,
  ICP,
  ManualLink,
  Outline,
  OutlineGenerateInput,
  ReferenceDoc,
} from "./types.ts";

// ────────────────────────────────────────────────────────────────────────────
// ICP section for the outline generator (different phrasing than the article
// writer; ported from server/routers.ts:1044-1101).
// ────────────────────────────────────────────────────────────────────────────

function formatList(items: string[] | undefined, label: string): string {
  if (!items?.length) return "";
  return `${label}:\n${items.map((item, i) => `  ${i + 1}. ${item}`).join("\n")}\n`;
}

function buildICPSectionForOutline(icp: ICP | undefined): string {
  if (!icp || !icp.name) return "";

  const demoLines = icp.demographics
    ? [
        icp.demographics.ageRange ? `Age Range: ${icp.demographics.ageRange}` : "",
        icp.demographics.location ? `Location: ${icp.demographics.location}` : "",
        icp.demographics.income ? `Income: ${icp.demographics.income}` : "",
        icp.demographics.education ? `Education: ${icp.demographics.education}` : "",
        icp.demographics.occupation ? `Occupation: ${icp.demographics.occupation}` : "",
        icp.demographics.other ? `Other: ${icp.demographics.other}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return `
=== IDEAL CUSTOMER PROFILE (ICP) - CRITICAL ===
The outline MUST be structured to serve this specific audience:

TARGET AUDIENCE: ${icp.name}
${icp.description ? `Who They Are: ${icp.description}` : ""}
${demoLines ? `\nDEMOGRAPHICS:\n${demoLines}` : ""}

${formatList(icp.painPoints, "PAIN POINTS (structure H2 headings around these)")}
${formatList(icp.goals, "GOALS (address these in content sections)")}
${formatList(icp.objections, "OBJECTIONS (create FAQ questions from these)")}
${formatList(icp.decisionTriggers, "DECISION TRIGGERS (weave into content flow)")}
${formatList(icp.trustSignals, "TRUST SIGNALS (incorporate in relevant sections)")}
${icp.searchBehavior ? `SEARCH BEHAVIOR: ${icp.searchBehavior}\n` : ""}
${formatList(icp.contentPreferences, "CONTENT PREFERENCES")}

ICP OUTLINE REQUIREMENTS:
1. At least 30% of H2 headings MUST directly reflect the pain points listed above
2. FAQ section MUST include questions that address the objections listed above
3. Include sections that speak to the decision triggers
4. Structure content to move the reader toward their goals
5. Use language and examples that resonate with "${icp.name}"
`;
}

// ────────────────────────────────────────────────────────────────────────────
// Brand voice section for the outline generator (ported from
// server/routers.ts:1104-1164).
// ────────────────────────────────────────────────────────────────────────────

const PERSPECTIVE_MAP: Record<string, string> = {
  first: "First person (we/our/us)",
  second: "Second person (you/your)",
  third: "Third person (they/their)",
};
const STYLE_MAP: Record<string, string> = {
  short: "Concise, punchy sentences. Paragraphs of 1-3 sentences only.",
  mixed: "Varied sentence lengths with natural rhythm. Paragraphs of 2-5 sentences only.",
  detailed: "Detailed, explanatory sentences. Paragraphs of 3-6 sentences maximum.",
};
const AVOID_LABELS: Record<string, string> = {
  jargon: "Overly technical jargon",
  salesy: "Sales-heavy language",
  fear: "Fear-based messaging",
  exaggerated: "Exaggerated claims",
  cliches: "Industry clichés",
  passive: "Passive voice",
  buzzwords: "Buzzwords",
  rhetorical: "Rhetorical questions",
  unverified: "Unverified statistics",
  competitor: "Competitor comparisons",
};

function buildBrandVoiceSectionForOutline(brandVoice: BrandVoice | undefined): string {
  if (!brandVoice) return "";

  let avoidItems: string[] = [];
  const avoidList = brandVoice.avoidList || "";
  if (avoidList.includes("PRESETS:") || avoidList.includes("CUSTOM:")) {
    const parts = avoidList.split("|");
    for (const part of parts) {
      if (part.startsWith("PRESETS:")) {
        const presetIds = part.replace("PRESETS:", "").split(",").filter(Boolean);
        avoidItems.push(...presetIds.map((id) => AVOID_LABELS[id] || id));
      } else if (part.startsWith("CUSTOM:")) {
        const custom = part.replace("CUSTOM:", "").trim();
        if (custom) avoidItems.push(...custom.split(",").map((s) => s.trim()).filter(Boolean));
      }
    }
  } else if (avoidList) {
    avoidItems = avoidList
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const perspective = brandVoice.perspective || "second";
  const style = brandVoice.sentenceStyle || "mixed";

  return `
=== BRAND VOICE GUIDELINES - APPLY TO ALL CONTENT ===
Voice Name: ${brandVoice.name}

TONE TRAITS: ${brandVoice.toneTraits || "Professional"}

WRITING PERSPECTIVE: ${PERSPECTIVE_MAP[perspective] || perspective}

SENTENCE STYLE: ${STYLE_MAP[style] || style}

${avoidItems.length > 0 ? `AVOID:\n${avoidItems.map((item) => `- ${item}`).join("\n")}` : ""}

${
  brandVoice.writingStyleSample
    ? `STYLE EXAMPLE (for tone reference only — do NOT copy phrases):\n"${brandVoice.writingStyleSample.slice(0, 500)}${
        brandVoice.writingStyleSample.length > 500 ? "..." : ""
      }"`
    : ""
}

BRAND VOICE REQUIREMENTS FOR OUTLINE:
1. Craft all section headings using the specified tone traits
2. Key points should reflect the writing perspective (${PERSPECTIVE_MAP[perspective] || perspective})
3. Hook and quick answer sections must match the brand tone
4. FAQ questions should be phrased in a way that matches the voice
5. Avoid anything listed in the "AVOID" section above
6. Plan section key points to be granular enough that each paragraph in the final article stays within the sentence style limits (${STYLE_MAP[style] || "Varied sentence lengths"})
`;
}

// ────────────────────────────────────────────────────────────────────────────
// Reference doc section for the outline generator (ported from
// server/routers.ts:1170-1199; 40k chars vs 80k for article writer).
// ────────────────────────────────────────────────────────────────────────────

function buildReferenceDocSectionForOutline(doc: ReferenceDoc | undefined): string {
  if (!doc?.content || !doc.name) return "";
  const maxChars = 40000;
  const truncated =
    doc.content.length > maxChars
      ? doc.content.substring(0, maxChars) + "\n[... document truncated for length ...]"
      : doc.content;

  return `
REFERENCE DOCUMENT — USE TO GROUND THE OUTLINE ("${doc.name}")
================================================================
The following reference document contains verified facts, figures, rules, and details about the topic.
Use this document to inform the outline structure and key points.

RULES FOR USING THE REFERENCE DOCUMENT IN THE OUTLINE:
1. When the reference document covers specific subtopics, eligibility rules, costs, procedures, or categories — create dedicated sections or key points for them.
2. Key points in each section should reference specific facts from the document rather than generic talking points.
3. If the reference document has a natural structure (e.g., categories, steps, eligibility tiers), mirror that structure in the outline where appropriate.
4. FAQ questions should address real questions that the reference document answers.
5. Do NOT just summarize the reference document — create an SEO-optimized outline that USES the document as a factual foundation.

=== REFERENCE DOCUMENT CONTENT ===
${truncated}
=== END REFERENCE DOCUMENT ===
`;
}

// ────────────────────────────────────────────────────────────────────────────
// Sitemap / manual link guidance lines
// ────────────────────────────────────────────────────────────────────────────

function buildLinkingHints(
  manualLinks: ManualLink[] | undefined,
  sitePageUrls: string[] | undefined,
  autoLinkCount: number,
): string {
  let out = "";
  if (manualLinks?.length) {
    out += `\n- The final article will include these internal links — plan sections where they fit naturally:\n${manualLinks
      .map((l) => `  • ${l.url}${l.anchorText ? ` (anchor: "${l.anchorText}")` : ""}`)
      .join("\n")}`;
  }
  if (sitePageUrls?.length) {
    out += `\n- The article will include ${autoLinkCount} internal links. Plan sections where these REAL page URLs fit naturally:\n${sitePageUrls
      .slice(0, 50)
      .map((u) => `  • ${u}`)
      .join("\n")}`;
  }
  return out;
}

// ────────────────────────────────────────────────────────────────────────────
// JSON schema for the outline response
//
// EXTENSION FROM ORIGINAL: each section/subSection now has a required
// `wordCount` field. Production RankPilot auto-distributes the user's total
// targetWordCount across sections; we replicate that here so the writer can
// honour per-section word budgets.
// ────────────────────────────────────────────────────────────────────────────

const OUTLINE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "SEO-optimized article title" },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          heading: { type: "string" },
          type: { type: "string", enum: ["h2", "h3"] },
          points: { type: "array", items: { type: "string" } },
          wordCount: {
            type: "integer",
            description:
              "Target word count for this section. Word counts across all sections should sum to (approximately) the user's total target word count.",
          },
          subSections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                heading: { type: "string" },
                type: { type: "string", enum: ["h2", "h3"] },
                points: { type: "array", items: { type: "string" } },
                wordCount: { type: "integer" },
              },
              required: ["id", "heading", "type", "points", "wordCount"],
              additionalProperties: false,
            },
          },
        },
        required: ["id", "heading", "type", "points", "wordCount", "subSections"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "sections"],
  additionalProperties: false,
} as const;

// ────────────────────────────────────────────────────────────────────────────
// Main outline-generation entry point
// ────────────────────────────────────────────────────────────────────────────

export async function generateOutline(input: OutlineGenerateInput): Promise<Outline> {
  const numSections = input.numSections ?? 7;
  const numFaqs = input.numFaqs ?? 4;
  const targetWordCount = input.targetWordCount ?? 2000;
  const tone = input.tone ?? "professional and informative";
  const contentType = input.contentType ?? "blog post";
  const autoLinkCount = input.autoLinkCount ?? 5;
  const currentYear = new Date().getFullYear();

  const icpSection = buildICPSectionForOutline(input.icp);
  const brandVoiceSection = buildBrandVoiceSectionForOutline(input.brandVoice);
  const referenceDocSection = buildReferenceDocSectionForOutline(input.referenceDoc);
  const researchSection = input.research ? buildResearchSection(input.research) : "";
  const linkingHints = buildLinkingHints(input.manualLinks, input.sitePageUrls, autoLinkCount);

  const systemPrompt = `You are an expert SEO content strategist. Generate a detailed article outline for the given keyword.

IMPORTANT — CURRENT DATE CONTEXT: The current year is ${currentYear}. All references to dates, years, regulations, trends, and time-sensitive topics MUST treat ${currentYear} as the present year. Do NOT reference 2024 or any prior year as "current."

Return a JSON object with:
- "title": A compelling, SEO-optimized article title
- "sections": An array of sections, each with:
  - "id": A unique string ID (use format "s1", "s2", etc.)
  - "heading": The section heading text
  - "type": "h2" for main sections
  - "points": Array of 2-4 key points to cover in this section
  - "wordCount": Integer — target word count for this section. Distribute the user's total target word count (${targetWordCount}) across all sections so they sum to approximately ${targetWordCount}. Allocate more words to substantive H2 sections (comparisons, how-tos, deep explanations) and fewer words to short sections (intro, conclusion, FAQ sub-answers). Each FAQ sub-section should target 40-80 words.
  - "subSections": Optional array of sub-sections with same structure but type "h3"

Guidelines:
- Create ${numSections} main sections
- Include an introduction section first
- Include a FAQ section with ${numFaqs} questions as sub-sections
- Include a conclusion section last
- Content type: ${contentType}
- Tone: ${tone}
- Target total word count: ${targetWordCount} words (distribute across sections via the wordCount field)
- UNIQUENESS: Plan section points that are specific and fresh — avoid generic talking points that appear in every article on this topic. Each outline should feel like a unique angle, not a template.
${input.additionalInstructions ? `- Additional instructions: ${input.additionalInstructions}` : ""}
${input.targetLocation ? `- Target location: ${input.targetLocation} — tailor the outline to be relevant for this geographic area` : ""}
${input.targetAudience ? `- Target audience: ${input.targetAudience} — structure the outline to address this audience's needs` : ""}
${linkingHints}
${icpSection}
${brandVoiceSection}
${researchSection}
${referenceDocSection}

Return ONLY valid JSON, no markdown code blocks.`;

  console.log(`[outline] system prompt: ${systemPrompt.length} chars`);
  console.log(`[outline] calling Claude (target ${numSections} sections, ${numFaqs} FAQs, ~${targetWordCount} words)…`);

  const response = await callClaude({
    system: systemPrompt,
    user: `Generate a detailed article outline for the keyword: "${input.keyword}"`,
    model: input.model,
    maxTokens: 4096,
    jsonSchemaHint: OUTLINE_SCHEMA,
  });

  const parsed = extractJSON(response.text);
  if (!parsed) throw new Error("Failed to parse outline from AI response");

  return {
    title: parsed.title,
    keyword: input.keyword,
    sections: parsed.sections,
  };
}
