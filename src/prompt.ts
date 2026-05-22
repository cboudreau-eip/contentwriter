import type {
  BrandVoice,
  CTA,
  GenerateInput,
  ICP,
  ManualLink,
  Outline,
  OutlineSection,
  ReferenceDoc,
} from "./types.ts";

// ────────────────────────────────────────────────────────────────────────────
// Outline → text (ported verbatim from server/routers.ts)
// ────────────────────────────────────────────────────────────────────────────

function outlineToText(sections: OutlineSection[]): string {
  return sections
    .map((section) => {
      let text = `## ${section.heading}\n`;
      if (typeof section.wordCount === "number" && section.wordCount > 0) {
        text += `[TARGET LENGTH: ~${section.wordCount} words for this section]\n`;
      }
      if (section.points) {
        text += section.points.map((p) => `- ${p}`).join("\n") + "\n";
      }
      if (section.aiInstructions?.trim()) {
        text += `[AI INSTRUCTIONS FOR THIS SECTION: ${section.aiInstructions.trim()}]\n`;
      }
      if (section.templateType) {
        if (section.templateType === "coverage-card") {
          text += `[TEMPLATE TYPE: coverage-card] — You MUST output the <h2> heading for this section as normal (e.g., <h2>${section.heading}</h2>). Then write a 1-2 sentence summary paragraph. Then write <h3>What It Covers</h3> followed by a <ul> list of 3-6 covered items. Then write <h3>What It Doesn't Cover</h3> followed by a <ul> list of 3-6 excluded items. End with a <p> starting with "Cost:" summarizing pricing. Do NOT add any special formatting, icons, borders, or wrapper divs — the styled card is added automatically in post-processing.\n`;
        } else {
          text += `[TEMPLATE TYPE: ${section.templateType}] — You MUST output the <h2> heading for this section as normal (e.g., <h2>${section.heading}</h2>), then write ONLY clean body content (1-3 concise paragraphs). Do NOT add any special formatting, icons, borders, or wrapper divs. The styled container will be added automatically in post-processing.\n`;
        }
      }
      if (section.backgroundColor && !section.templateType) {
        text += `[BACKGROUND COLOR: Wrap this entire section (heading + content) in a <div> with style="background-color: ${section.backgroundColor}; border-radius: 12px; padding: 24px 28px; margin: 16px 0;"]\n`;
      }
      if (section.subSections) {
        for (const sub of section.subSections) {
          text += `### ${sub.heading}\n`;
          if (typeof sub.wordCount === "number" && sub.wordCount > 0) {
            text += `[TARGET LENGTH: ~${sub.wordCount} words for this sub-section]\n`;
          }
          if (sub.points) {
            text += sub.points.map((p) => `- ${p}`).join("\n") + "\n";
          }
          if (sub.aiInstructions?.trim()) {
            text += `[AI INSTRUCTIONS FOR THIS SUB-SECTION: ${sub.aiInstructions.trim()}]\n`;
          }
          if (sub.templateType) {
            text += `[TEMPLATE TYPE: ${sub.templateType}] — You MUST output the <h3> heading for this sub-section as normal (e.g., <h3>${sub.heading}</h3>), then write ONLY clean body content (1-3 concise paragraphs). Do NOT add any special formatting, icons, borders, or wrapper divs. The styled container will be added automatically in post-processing.\n`;
          }
          if (sub.backgroundColor && !sub.templateType) {
            text += `[BACKGROUND COLOR: Wrap this entire sub-section (heading + content) in a <div> with style="background-color: ${sub.backgroundColor}; border-radius: 12px; padding: 24px 28px; margin: 16px 0;"]\n`;
          }
        }
      }
      return text;
    })
    .join("\n");
}

// ────────────────────────────────────────────────────────────────────────────
// ICP section
// ────────────────────────────────────────────────────────────────────────────

function formatList(items: string[] | undefined, prefix: string): string {
  if (!items?.length) return "";
  return `${prefix}:\n${items.map((item, i) => `${i + 1}. ${item}`).join("\n")}`;
}

function buildICPSection(icp: ICP | undefined, outline: Outline): string {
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

  const painsSection = formatList(icp.painPoints, "PAIN POINTS (emphasize these problems)");
  const goalsSection = formatList(icp.goals, "GOALS (what they want to achieve)");
  const objectionsSection = formatList(icp.objections, "COMMON OBJECTIONS (address these concerns)");
  const triggersSection = formatList(icp.decisionTriggers, "DECISION TRIGGERS (what prompts action)");
  const trustSection = formatList(icp.trustSignals, "TRUST SIGNALS (what builds confidence)");
  const contentPrefsSection = formatList(icp.contentPreferences, "CONTENT PREFERENCES");

  const topic = outline.keyword ?? outline.title;

  return `
IDEAL CUSTOMER PROFILE (ICP) - CONTENT TARGETING LAYER
======================================================
ICP works alongside Brand Voice: Brand Voice controls HOW content sounds (tone, personality, style).
ICP controls WHO content is written for (pain points, framing, vocabulary, examples).
If any guidance overlaps, Brand Voice takes priority for tone/style.

TARGET AUDIENCE:
- ICP Name: ${icp.name}
${icp.description ? `- Who They Are: ${icp.description}` : ""}
${demoLines ? `\nDEMOGRAPHICS:\n${demoLines}` : ""}
${icp.searchBehavior ? `\nSEARCH BEHAVIOR: ${icp.searchBehavior}` : ""}

${painsSection}

${goalsSection}

${objectionsSection}

${triggersSection}

${trustSection}

${contentPrefsSection}

=== ICP ENFORCEMENT RULES (MUST FOLLOW) ===

**FIT CHECK (do this first):**
Before writing, verify the topic "${topic}" aligns with the ICP "${icp.name}".
If the topic doesn't directly serve this audience, adjust the angle to match their needs.

**RULE 1 - INTRO:** The article introduction must resonate with the ICP audience, but VARY the opening approach each time. Do NOT start with "If you are [ICP description]" or any formulaic audience-addressing pattern. Instead, rotate among these opening strategies:
  - Lead with a surprising statistic or fact
  - Open with a specific scenario or mini-story
  - Start with a bold claim or common misconception
  - Begin with a question that reflects a real pain point
  - Open with a recent change, news, or trend relevant to the topic
  The ICP context should emerge naturally within the first few paragraphs, not be stated as a direct address in sentence one.

**RULE 2 - HEADINGS:** At least 30% of H2/H3 headings must reflect ICP pain points or intent language.

**RULE 3 - FAQs:** At least 60% of FAQ questions must be derived from the ICP's objections and decision triggers listed above.

**RULE 4 - EXAMPLES:** Include at least 2 examples or scenarios that are consistent with "${icp.description || icp.name}".

**RULE 5 - TRUST:** Naturally incorporate at least 2 trust signals from the list above into the content.

**RULE 6 - COMPLIANCE:** Avoid guarantees, exaggerated claims, or fear-based messaging.

IMPORTANT: Do NOT add any ICP metadata, snapshots, or debugging information to the article. The ICP guidance should influence the content naturally without any visible markers.
`;
}

// ────────────────────────────────────────────────────────────────────────────
// Brand voice section
// ────────────────────────────────────────────────────────────────────────────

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

const SENTENCE_STYLES: Record<string, { label: string; rules: string }> = {
  short: {
    label: "Short and Direct",
    rules: `- Keep most sentences under 12 words. Aim for punchy, direct phrasing.
- Paragraphs MUST be 1-3 sentences maximum. Break up any paragraph longer than 3 sentences.
- Eliminate filler words, qualifiers, and unnecessary clauses.
- Prefer simple sentence structures. Avoid compound-complex sentences.
- Each paragraph should make ONE clear point, then move on.`,
  },
  mixed: {
    label: "Mixed (Varied and Natural Rhythm)",
    rules: `- Vary sentence length: short for emphasis, medium for clarity, longer for explanation.
- Paragraphs MUST be 2-5 sentences maximum. NEVER write a paragraph longer than 5 sentences.
- If a paragraph exceeds 5 sentences, split it into two separate paragraphs.
- Create natural rhythm by alternating short and medium sentences.
- Each paragraph should cover one idea or sub-point before starting a new paragraph.`,
  },
  detailed: {
    label: "Detailed and Explanatory",
    rules: `- Use longer sentences with expanded context and thorough explanations where needed.
- Paragraphs can be 3-6 sentences, but NEVER exceed 6 sentences per paragraph.
- Include transitional phrases to connect ideas smoothly.
- Balance detail with readability — break up dense sections with shorter transitional paragraphs.`,
  },
};

function buildBrandVoiceSection(brandVoice: BrandVoice | undefined): string {
  if (!brandVoice) return "";

  let primaryTones: string[] = [];
  let supportingTones: string[] = [];
  const toneTraits = brandVoice.toneTraits || "";
  if (toneTraits.includes("PRIMARY:") || toneTraits.includes("SUPPORTING:")) {
    const parts = toneTraits.split("|");
    for (const part of parts) {
      if (part.startsWith("PRIMARY:")) {
        primaryTones = part.replace("PRIMARY:", "").split(",").filter(Boolean);
      } else if (part.startsWith("SUPPORTING:")) {
        supportingTones = part.replace("SUPPORTING:", "").split(",").filter(Boolean);
      }
    }
  } else {
    primaryTones = toneTraits
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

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

  const sentenceStyle = SENTENCE_STYLES[brandVoice.sentenceStyle || "mixed"] || SENTENCE_STYLES.mixed;
  const perspectiveLine =
    brandVoice.perspective === "first"
      ? "First person (use 'we', 'our', 'us')"
      : brandVoice.perspective === "third"
      ? "Third person (neutral/objective perspective)"
      : "Second person (address reader as 'you', 'your')";

  return `BRAND VOICE GUIDELINES (FOLLOW THESE CAREFULLY):
Voice Name: ${brandVoice.name}

PRIMARY TONE (emphasize these most): ${primaryTones.length > 0 ? primaryTones.join(", ") : "Professional"}
${supportingTones.length > 0 ? `SUPPORTING TONE (subtle undertones): ${supportingTones.join(", ")}` : ""}

PERSPECTIVE: ${perspectiveLine}

SENTENCE STYLE: ${sentenceStyle.label}

=== PARAGRAPH & SENTENCE STRUCTURE RULES (MANDATORY — DO NOT IGNORE) ===
${sentenceStyle.rules}

CRITICAL: These paragraph length rules are NON-NEGOTIABLE. After writing each section, review it and break up any paragraph that violates the sentence count limit above. Wall-of-text paragraphs are the #1 quality failure.
=== END STRUCTURE RULES ===

${avoidItems.length > 0 ? `THINGS TO STRICTLY AVOID (these are hard constraints):\n${avoidItems.map((item) => `- DO NOT use ${item}`).join("\n")}\n` : ""}
${
  brandVoice.writingStyleSample
    ? `
Writing Style Example (learn the STYLE, not the content):
"""
${brandVoice.writingStyleSample}
"""
CRITICAL - DO NOT COPY from the example above:
- Do NOT reuse any specific phrases, sentences, statistics, or openings from this sample
- Do NOT start your article with the same hook or premise as this sample
- Do NOT repeat any statistics, numbers, or data points from this sample — find different ones
- The sample demonstrates TONE and STYLE patterns only — extract the rhythm, word choice tendencies, and structural approach
- Create a FRESH opening and unique phrasing relevant to your assigned topic`
    : ""
}

IMPORTANT: Apply these brand voice guidelines throughout the ENTIRE article. The tone, word choice, perspective, and sentence structure must be consistent from start to finish.`;
}

// ────────────────────────────────────────────────────────────────────────────
// CTA, secondary keywords, linking, reference doc
// ────────────────────────────────────────────────────────────────────────────

function buildCTASection(cta: CTA | undefined): string {
  if (!cta) return "";
  const placement = cta.placement ?? "end";
  return `\n\nCALL TO ACTION:\nInsert the following CTA naturally in the article (placement: ${placement}):\n"${cta.content}"\n${cta.buttonText ? `Button text: "${cta.buttonText}"` : ""}\n${cta.url ? `Link URL: ${cta.url}` : ""}`;
}

function buildSecondaryKeywordsSection(keywords: string[] | undefined): string {
  if (!keywords?.length) return "";
  return `\n\nSECONDARY KEYWORDS & LSI TERMS (MUST naturally incorporate):\nThe following keywords and terms should be woven naturally throughout the article to improve topical coverage and semantic relevance. Do NOT force them — use them where they fit contextually. Aim to include each term at least once, but prioritize natural readability over keyword stuffing:\n${keywords.map((k) => `- "${k}"`).join("\n")}\nThese terms help search engines understand the article's topical depth and authority. Distribute them across different sections rather than clustering them in one place.`;
}

function buildLinkingSection(
  manualLinks: ManualLink[] | undefined,
  sitePageUrls: string[] | undefined,
  autoLinkCount: number,
  minInternalLinks: number,
): string {
  let out = "";
  if (manualLinks?.length) {
    out += `\n\nMANUAL INTERNAL LINKS (MUST include all of these):\n${manualLinks
      .map(
        (l, i) =>
          `${i + 1}. Link to "${l.url}"${l.anchorText ? ` using anchor text "${l.anchorText}"` : " with contextually appropriate anchor text"}`,
      )
      .join("\n")}\nWeave these links naturally into the article body. Use <a href="URL">anchor text</a> format. IMPORTANT: Anchor text must be 2-7 words — a short key phrase, NOT a full sentence.`;
  }

  if (sitePageUrls?.length) {
    const effectiveInternalCount = Math.min(autoLinkCount, sitePageUrls.length);
    const guaranteedInternal = Math.min(minInternalLinks, sitePageUrls.length);
    out += `\n\nAUTOMATIC INTERNAL LINKING (MANDATORY):\nYou MUST insert a MINIMUM of ${guaranteedInternal} internal link${guaranteedInternal !== 1 ? "s" : ""} from the SITE PAGES list below. Internal links are REQUIRED — they take priority over external citation links when both options exist for the same claim.\n\nTarget total internal links: ${effectiveInternalCount} (minimum guaranteed: ${guaranteedInternal}).\nChoose URLs that are contextually relevant to the article topic. Use <a href="URL">anchor text</a> format.\nIMPORTANT: Anchor text must be 2-7 words — a short key phrase, NOT a full sentence.\nCRITICAL: Only use exact URLs from the list below. NEVER fabricate or invent URLs.\n\nSITE PAGES (internal links MUST come from this list ONLY):\n${sitePageUrls.map((u) => `  - ${u}`).join("\n")}`;
  }

  return out;
}

function buildReferenceDocSection(doc: ReferenceDoc | undefined): string {
  if (!doc?.content || !doc.name) return "";

  const maxChars = 80000;
  const truncated =
    doc.content.length > maxChars
      ? doc.content.substring(0, maxChars) + "\n[... document truncated for length ...]"
      : doc.content;

  return `
REFERENCE DOCUMENT — FACTUAL SOURCE ("${doc.name}")
================================================================
The following reference document contains verified facts, figures, rules, and details about the topic.
You MUST use this document as your PRIMARY factual source when writing the article.

RULES FOR USING THE REFERENCE DOCUMENT:
1. When the reference document provides specific numbers, dates, eligibility rules, costs, or procedures — use them EXACTLY as stated. Do NOT invent alternative figures.
2. When the reference document covers a topic that overlaps with a section in the outline, ground that section's content in the reference material.
3. Do NOT copy the reference document verbatim — synthesize and rewrite the information in your own words while preserving factual accuracy.
4. If the reference document contradicts your training data, ALWAYS defer to the reference document (it is more current and authoritative).
5. You may add supplementary information beyond what the reference document covers, but NEVER contradict it.
6. Do NOT mention or cite "the reference document" in the article text — the reader should not know it exists. Simply use the facts naturally.

=== REFERENCE DOCUMENT CONTENT ===
${truncated}
=== END REFERENCE DOCUMENT ===
`;
}

// ────────────────────────────────────────────────────────────────────────────
// Main system prompt (ported verbatim from server/routers.ts:2817-2879)
// ────────────────────────────────────────────────────────────────────────────

export interface BuiltPrompt {
  system: string;
  user: string;
  outlineText: string;
  totalLinkLimit: number;
}

export function buildArticlePrompt(input: GenerateInput): BuiltPrompt {
  const outline = input.outline;
  const targetWordCount = input.targetWordCount ?? 2000;
  const tone = input.tone ?? "a professional and informative";
  const outputFormat = input.outputFormat ?? "html";
  const autoLinkCount = input.autoLinkCount ?? 5;
  const minInternalLinks = input.minInternalLinks ?? 3;
  const manualLinkCount = input.manualLinks?.length ?? 0;
  const totalLinkLimit = autoLinkCount + manualLinkCount;

  const outlineText = outlineToText(outline.sections);

  const icpSection = buildICPSection(input.icp, outline);
  const brandVoiceSection = buildBrandVoiceSection(input.brandVoice);
  const ctaContext = buildCTASection(input.cta);
  const secondaryKeywordsInstructions = buildSecondaryKeywordsSection(input.secondaryKeywords);
  const linkingInstructions = buildLinkingSection(
    input.manualLinks,
    input.sitePageUrls,
    autoLinkCount,
    minInternalLinks,
  );
  const referenceDocSection = buildReferenceDocSection(input.referenceDoc);

  const formatInstructions =
    outputFormat === "plaintext"
      ? `- Output as PLAIN TEXT with markdown-style headings (## for H2, ### for H3). Do NOT use HTML tags.\n- Use plain text formatting: **bold**, bullet points with -, numbered lists with 1. 2. 3.`
      : `- Use proper HTML formatting: <h2>, <h3>, <p>, <ul>, <li>, <strong>, <em>, <table>, <thead>, <tbody>, <tr>, <th>, <td> tags\n- For links use <a href="URL">anchor text</a> format`;

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.toLocaleString("en-US", { month: "long" });

  const targetKeyword = outline.keyword ?? outline.title;

  const system = `You are an expert SEO content writer. Write a comprehensive, well-structured article based on the provided outline.

IMPORTANT — CURRENT DATE CONTEXT: Today's date is ${currentMonth} ${currentYear}. You MUST treat ${currentYear} as the current year. All references to dates, years, statistics, regulations, and time-sensitive information MUST reflect ${currentYear} as the present year. Do NOT reference 2024 or any prior year as "current" or "this year." If citing statistics or data, prefer the most recent available and clearly label the year of the data.

Guidelines:
- Write in ${tone} tone
- Target approximately ${targetWordCount} words
${formatInstructions}
- Include a compelling introduction that hooks the reader
- CRITICAL - INTRO VARIETY: Every article must open differently. NEVER start with "If you are...", "Whether you are...", "As a...", or any direct audience-addressing formula. Rotate opening strategies: surprising facts, bold claims, mini-stories, provocative questions, or recent trends. The reader's context should emerge naturally, not be stated upfront.
- Each section should flow naturally into the next
- Include relevant statistics and examples where appropriate — but NEVER reuse generic or overused statistics. Each article must cite DIFFERENT data points. Specifically:
  * Do NOT use the phrase "More than 33 million Americans" or any variation of it
  * Do NOT recycle the same statistics across articles — if a stat feels like a "go-to" default, find a more specific or recent one instead
  * Prefer specific, niche statistics over broad national figures that appear in every article on this topic
  * When citing numbers, vary the framing (percentages vs. absolute numbers vs. comparisons vs. ratios)
- CONTENT UNIQUENESS: Every article must feel distinct. Avoid formulaic phrases, recycled openings, and boilerplate sentences that could appear in any article on this topic. Write as if the reader has already read 10 other articles on this subject — give them something they haven't seen before.
- End with a strong conclusion and call to action
- Optimize for the target keyword: "${targetKeyword}"
- Make the content comprehensive, authoritative, and reader-friendly
- Include bullet points and numbered lists where appropriate
- CRITICAL: Follow the PARAGRAPH & SENTENCE STRUCTURE RULES from the Brand Voice section exactly. Do NOT write wall-of-text paragraphs.
- FAQ ANSWER RULES (CRITICAL): When writing FAQ sections, each answer MUST be 2-4 sentences maximum (40-80 words). Lead directly with the answer — no preamble, no "Short Answer:" prefix, no "Great question" openers. Give one supporting detail if needed, then stop. FAQ answers must be scannable and conversational, NOT essay-length explanations.
- PER-SECTION WORD COUNT TARGETS: Some sections include a [TARGET LENGTH: ~N words for this section] directive. You MUST size your writing to land within +/-15% of that target for each section. The per-section targets sum to (approximately) the overall ${targetWordCount}-word goal — respecting them is how you hit the total. Do NOT let any one section grossly exceed its budget; trim or split if needed.
- PER-SECTION AI INSTRUCTIONS: Some sections in the outline may include [AI INSTRUCTIONS FOR THIS SECTION: ...] or [AI INSTRUCTIONS FOR THIS SUB-SECTION: ...] directives. You MUST follow these instructions precisely when writing that specific section. These may request specific content formats (tables, charts, bullet lists), specific focus areas, examples, statistics, or other structural requirements. Treat them as mandatory requirements for that section.
- TEMPLATE SECTIONS: Some sections may include a [TEMPLATE TYPE: ...] directive. For ALL template sections, you MUST output the <h2> heading as normal. Do NOT add any special formatting, icons, borders, or wrapper divs — styled containers are added automatically in post-processing.
  * [TEMPLATE TYPE: pro-tip] or [TEMPLATE TYPE: summary]: Write ONLY clean body content (1-3 concise paragraphs) after the heading.
  * [TEMPLATE TYPE: use-cases]: Write a brief intro paragraph (1-2 sentences), then 3-5 use cases. Each use case MUST be formatted as: <p><strong>Use Case Title</strong></p><p>Description in 1-2 sentences.</p>. Do NOT use bullet points, numbered lists, or <h3> sub-headings for use cases. Each use case must be a separate <strong>-paragraph pair.
  * [TEMPLATE TYPE: coverage-card]: Write a 1-2 sentence summary paragraph first. Then write <h3>What It Covers</h3> followed by a <ul> list of 3-6 covered items (concise phrases, not full sentences). Then write <h3>What It Doesn't Cover</h3> followed by a <ul> list of 3-6 excluded items. End with a <p> that starts with "Cost:" summarizing key pricing info (premiums, deductibles, copays). The styled card with blue header, two-column layout, and cost callout box is added automatically in post-processing.
- BACKGROUND COLOR SECTIONS: Some sections may include a [BACKGROUND COLOR: ...] directive. When present, you MUST wrap the entire section content (including the heading) inside a <div> with the exact inline style specified. The heading should be INSIDE the div. This creates a visually highlighted box for that section. Example: <div style="background-color: #EFF6FF; border-radius: 12px; padding: 24px 28px; margin: 16px 0;"><h2>Key Takeaways</h2><ul><li>Point 1</li><li>Point 2</li></ul></div>
- TABLE FORMAT RULES: When AI instructions request a table or comparison table, you MUST output a proper HTML table using <table>, <thead>, <tbody>, <tr>, <th>, and <td> tags. NEVER use markdown table syntax (pipes |). The table must have a <thead> with <th> header cells and a <tbody> with <td> data cells. Always include at least 3 data rows. Example format:
  <table><thead><tr><th>Feature</th><th>Option A</th><th>Option B</th></tr></thead><tbody><tr><td>Price</td><td>$10</td><td>$20</td></tr></tbody></table>
- ANCHOR TEXT LENGTH RULES (applies to ALL links — internal and external):
  * Anchor text MUST be 2-7 words. NEVER wrap an entire sentence or clause as a link.
  * BAD (too long): <a href="...">Medigap policies are sold by private insurers to help cover the out-of-pocket costs that Original Medicare leaves behind</a>
  * GOOD (concise): Medigap policies are sold by private insurers to help cover <a href="...">out-of-pocket costs</a> that Original Medicare leaves behind
  * BAD (too long): <a href="...">Breaking the comparison into steps makes it manageable</a>
  * GOOD (concise): Breaking the comparison into <a href="...">manageable steps</a> helps simplify the process
  * The linked phrase should be a natural keyword or key concept, NOT a full sentence
- TOTAL LINK LIMIT: The entire article must contain NO MORE THAN ${totalLinkLimit} links in total (internal + external combined). Count every <a href> tag. Do NOT exceed this limit.
- CITATION LINK RULES: When inserting any external links or citations:
  * NEVER use generic anchor text like "Learn more at", "Find out more", "Click here", "Visit", or just the source name
  * The anchor text MUST be the actual claim or fact being cited, kept to 2-7 words (e.g., <a href="...">covers outpatient services</a>)
  * NEVER link to a homepage URL — always use the most specific deep page URL relevant to the claim
- URL INTEGRITY RULE (CRITICAL): When writing any <a href="..."> tag, the ENTIRE href value MUST be on a single line with NO line breaks, spaces, or newlines inside the URL. A URL like "https://www.example.com/path/" must be written exactly as-is — never split across lines, never insert spaces between characters. Breaking a URL across lines corrupts the link and causes raw text to appear in the article.
${input.targetLocation ? `- Target location: ${input.targetLocation} — include location-specific information, examples, regulations, or references relevant to this area` : ""}
${input.targetAudience ? `- Target audience: ${input.targetAudience} — tailor language, examples, and depth to this specific audience` : ""}
${input.additionalInstructions ? `- Additional instructions: ${input.additionalInstructions}` : ""}
${
  input.bannedPhrases?.length
    ? `
=== BANNED PHRASES (ABSOLUTE HARD CONSTRAINT) ===
The following phrases MUST NEVER appear in the generated content under any circumstances. Do not use them, rephrase them, or include close variations:
${input.bannedPhrases.map((p) => `- "${p}"`).join("\n")}
If you find yourself about to write any of these phrases, stop and rephrase using completely different wording.
=== END BANNED PHRASES ===`
    : ""
}

${brandVoiceSection}

${icpSection}
${ctaContext}
${secondaryKeywordsInstructions}
${linkingInstructions}
${referenceDocSection}

Return ONLY the ${outputFormat === "plaintext" ? "plain text" : "HTML"} content of the article body${outputFormat === "html" ? " (no <html>, <head>, or <body> tags)" : ""}. Start with the first ${outputFormat === "plaintext" ? "## heading" : "<h2> section"}.`;

  const user = `Write the full article based on this outline:\n\nTitle: ${outline.title}\n\n${outlineText}`;

  return { system, user, outlineText, totalLinkLimit };
}

// ────────────────────────────────────────────────────────────────────────────
// Meta title / description prompt (ported from server/routers.ts:2947-2967)
// ────────────────────────────────────────────────────────────────────────────

export interface MetaPrompt {
  system: string;
  user: string;
  schema: unknown;
}

export function buildMetaPrompt(title: string, keyword: string, contentSnippet: string): MetaPrompt {
  return {
    system:
      "Generate an SEO meta title (max 60 chars) and meta description (max 155 chars) for the given article. Return JSON with 'metaTitle' and 'metaDescription' fields only.",
    user: `Article title: ${title}\nKeyword: ${keyword}\nFirst 500 chars: ${contentSnippet}`,
    schema: {
      type: "object",
      properties: {
        metaTitle: { type: "string" },
        metaDescription: { type: "string" },
      },
      required: ["metaTitle", "metaDescription"],
      additionalProperties: false,
    },
  };
}
