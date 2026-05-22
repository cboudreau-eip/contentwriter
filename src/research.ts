import { callClaude } from "./claude.ts";
import { extractJSON } from "./postProcess.ts";
import type { ResearchFindings, ResearchInput } from "./types.ts";

const RESEARCH_SCHEMA = {
  type: "object",
  properties: {
    statistics: {
      type: "array",
      items: {
        type: "object",
        properties: {
          fact: { type: "string" },
          value: { type: "string" },
          source: { type: "string" },
          sourceUrl: { type: "string" },
          year: { type: "string" },
        },
        required: ["fact", "value", "source", "sourceUrl", "year"],
        additionalProperties: false,
      },
    },
    authoritativeSources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          url: { type: "string" },
          type: { type: "string" },
          description: { type: "string" },
        },
        required: ["name", "url", "type", "description"],
        additionalProperties: false,
      },
    },
    experts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          credentials: { type: "string" },
          organization: { type: "string" },
          notableQuote: { type: "string" },
        },
        required: ["name", "credentials", "organization", "notableQuote"],
        additionalProperties: false,
      },
    },
    commonQuestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          searchVolume: { type: "string" },
          intent: { type: "string" },
        },
        required: ["question", "searchVolume", "intent"],
        additionalProperties: false,
      },
    },
    competitorAngles: {
      type: "array",
      items: {
        type: "object",
        properties: {
          angle: { type: "string" },
          description: { type: "string" },
          differentiator: { type: "string" },
        },
        required: ["angle", "description", "differentiator"],
        additionalProperties: false,
      },
    },
    keyTakeaways: { type: "array", items: { type: "string" } },
  },
  required: [
    "statistics",
    "authoritativeSources",
    "experts",
    "commonQuestions",
    "competitorAngles",
    "keyTakeaways",
  ],
  additionalProperties: false,
} as const;

function buildReferenceDocSectionForResearch(input: ResearchInput): string {
  if (!input.referenceDoc?.content || !input.referenceDoc.name) return "";
  const maxChars = 40000;
  const truncated =
    input.referenceDoc.content.length > maxChars
      ? input.referenceDoc.content.substring(0, maxChars) + "\n[... document truncated for length ...]"
      : input.referenceDoc.content;

  return `
REFERENCE DOCUMENT — USE AS SUPPLEMENTARY FACTUAL SOURCE ("${input.referenceDoc.name}")
================================================================
The following reference document contains verified facts, figures, rules, and details about the topic.
Use this document to SUPPLEMENT and GROUND your research findings.

RULES FOR USING THE REFERENCE DOCUMENT IN RESEARCH:
1. Extract specific statistics, data points, and figures from this document and include them in your statistics section — these are VERIFIED facts.
2. If the document cites specific sources or URLs, include those in your authoritative sources section.
3. Use the document's content to inform your key takeaways — ground them in real facts rather than generic observations.
4. If the document mentions specific experts, organizations, or programs, reference them in your findings.
5. The document should SUPPLEMENT your research, not replace it — still find additional external sources and data points beyond what the document covers.
6. When a statistic from the document conflicts with your training data, PREFER the document's version.

=== REFERENCE DOCUMENT CONTENT ===
${truncated}
=== END REFERENCE DOCUMENT ===
`;
}

export async function researchTopic(input: ResearchInput): Promise<ResearchFindings> {
  const currentYear = new Date().getFullYear();
  const referenceDocSection = buildReferenceDocSectionForResearch(input);

  const researchPrompt = `You are an expert research assistant conducting comprehensive topic research for content creation.

CURRENT DATE: ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
CURRENT YEAR: ${currentYear}

RESEARCH TOPIC: "${input.topic}"
${input.keyword ? `PRIMARY KEYWORD: "${input.keyword}"` : ""}
${input.niche ? `INDUSTRY/NICHE: "${input.niche}"` : ""}
${referenceDocSection}
Conduct thorough research and provide findings in these categories:

1. STATISTICS & DATA POINTS
- Find 5-8 relevant statistics, facts, or data points
- Include specific numbers, percentages, or metrics
- MANDATORY: Prioritize ${currentYear} data first. Only use ${currentYear - 1} data if no ${currentYear} data exists for that specific statistic.
- NEVER use data from ${currentYear - 2} or earlier when more recent data is available.
- All statistics must reflect the most current figures available as of ${currentYear}.
- Cite specific, real sources (government agencies, research organizations, industry reports)

2. AUTHORITATIVE SOURCES
- List 5-7 authoritative sources on this topic
- Include .gov, .edu, major industry publications, and research organizations
- Provide specific URLs where possible
- Categorize by type (government, academic, industry, research, news)

3. EXPERTS & THOUGHT LEADERS
- Identify 3-5 recognized experts in this field
- Include their credentials, organization, and any notable quotes
- Focus on people frequently cited in authoritative content

4. COMMON QUESTIONS (People Also Ask)
- List 6-8 questions people commonly search for on this topic
- Indicate search intent (informational, transactional, navigational)
- These should inform FAQ sections

5. COMPETITOR CONTENT ANGLES
- Identify 4-6 common angles or approaches used in top-ranking content
- Note potential differentiators or underserved angles

6. KEY TAKEAWAYS
- Summarize 3-5 essential points a writer should know before creating content

IMPORTANT RULES:
- The current year is ${currentYear}. ALL data, statistics, and sources MUST be from ${currentYear} whenever available.
- If ${currentYear} data is not yet published for a specific metric, use ${currentYear - 1} data and explicitly note it as "(${currentYear - 1}, latest available)".
- NEVER present ${currentYear - 2} or older data without flagging it as potentially outdated.
- The "year" field in statistics MUST accurately reflect the data year — do NOT fabricate ${currentYear} dates for older data.
- Only cite real, verifiable sources that actually exist
- Be specific with URLs - use actual page paths, not just homepages
- If you're uncertain about exact URLs, use the base domain
- Make statistics specific and actionable for content creation
- Questions should reflect real user search intent`;

  const systemPrompt = `You are an expert research assistant. The current year is ${currentYear}. Always prioritize ${currentYear} data and sources. Return ONLY valid JSON, no markdown fences or explanation.`;

  console.log(`[research] calling Claude for topic research…`);
  const response = await callClaude({
    system: systemPrompt,
    user: researchPrompt,
    model: input.model,
    maxTokens: 4096,
    jsonSchemaHint: RESEARCH_SCHEMA,
  });

  const findings = extractJSON(response.text);
  if (!findings) throw new Error("Failed to parse research findings");

  return {
    topic: input.topic,
    researchedAt: new Date().toISOString(),
    statistics: findings.statistics || [],
    authoritativeSources: findings.authoritativeSources || [],
    experts: findings.experts || [],
    commonQuestions: findings.commonQuestions || [],
    competitorAngles: findings.competitorAngles || [],
    keyTakeaways: findings.keyTakeaways || [],
  };
}

/** Used by outline generation prompt to inject research context. */
export function buildResearchSection(research: ResearchFindings): string {
  const currentYear = new Date().getFullYear();
  let section = `\n=== RESEARCH FINDINGS - USE THESE TO INFORM THE OUTLINE ===\nCurrent Year: ${currentYear}. Always use the most recent data available. Prefer ${currentYear} data over older data.\n\n`;

  if (research.statistics?.length) {
    section += `STATISTICS & DATA POINTS TO REFERENCE:\n`;
    research.statistics.slice(0, 6).forEach((stat, i) => {
      section += `  ${i + 1}. ${stat.value} - ${stat.fact} (${stat.source}${stat.year ? `, ${stat.year}` : ""})\n`;
    });
    section += "\n";
  }

  if (research.authoritativeSources?.length) {
    section += `AUTHORITATIVE SOURCES TO CITE:\n`;
    research.authoritativeSources.slice(0, 5).forEach((source, i) => {
      section += `  ${i + 1}. ${source.name} (${source.type}) - ${source.description}\n`;
    });
    section += "\n";
  }

  if (research.experts?.length) {
    section += `EXPERTS TO REFERENCE FOR E-E-A-T:\n`;
    research.experts.slice(0, 4).forEach((expert, i) => {
      section += `  ${i + 1}. ${expert.name}, ${expert.credentials}`;
      if (expert.notableQuote) section += ` - "${expert.notableQuote}"`;
      section += "\n";
    });
    section += "\n";
  }

  if (research.commonQuestions?.length) {
    section += `COMMON QUESTIONS (USE FOR FAQ SECTION):\n`;
    research.commonQuestions.slice(0, 6).forEach((q, i) => {
      section += `  ${i + 1}. ${q.question} [${q.intent}]\n`;
    });
    section += "\n";
  }

  if (research.competitorAngles?.length) {
    section += `COMPETITOR ANGLES (DIFFERENTIATE FROM THESE):\n`;
    research.competitorAngles.slice(0, 4).forEach((angle, i) => {
      section += `  ${i + 1}. ${angle.angle}`;
      if (angle.differentiator) section += ` → Differentiate by: ${angle.differentiator}`;
      section += "\n";
    });
    section += "\n";
  }

  if (research.keyTakeaways?.length) {
    section += `KEY POINTS TO COVER:\n`;
    research.keyTakeaways.forEach((takeaway, i) => {
      section += `  ${i + 1}. ${takeaway}\n`;
    });
    section += "\n";
  }

  section += `RESEARCH INTEGRATION REQUIREMENTS:
1. Structure the outline to address the common questions in the FAQ section
2. Reference statistics in relevant sections (include source names)
3. Create content that differentiates from competitor angles
4. Design headings that cover the key takeaways
5. Include expert references where credibility matters\n`;

  return section;
}
