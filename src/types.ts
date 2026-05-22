export interface OutlineSection {
  id: string;
  heading: string;
  type: "h2" | "h3";
  points?: string[];
  /** Per-section word count target. Production RankPilot field. */
  wordCount?: number;
  subSections?: OutlineSection[];
  aiInstructions?: string;
  backgroundColor?: string;
  templateType?: "pro-tip" | "summary" | "use-cases" | "coverage-card";
}

export interface Outline {
  title: string;
  keyword?: string;
  sections: OutlineSection[];
}

// ────────────────────────────────────────────────────────────────────────────
// Research (ported from server/routers.ts:744-939 + shared/research-types.ts)
// ────────────────────────────────────────────────────────────────────────────

export interface ResearchStatistic {
  fact: string;
  value: string;
  source: string;
  sourceUrl: string;
  year: string;
}

export interface ResearchSource {
  name: string;
  url: string;
  type: string;
  description: string;
}

export interface ResearchExpert {
  name: string;
  credentials: string;
  organization: string;
  notableQuote: string;
}

export interface ResearchQuestion {
  question: string;
  searchVolume: string;
  intent: string;
}

export interface ResearchAngle {
  angle: string;
  description: string;
  differentiator: string;
}

export interface ResearchFindings {
  topic: string;
  researchedAt: string;
  statistics: ResearchStatistic[];
  authoritativeSources: ResearchSource[];
  experts: ResearchExpert[];
  commonQuestions: ResearchQuestion[];
  competitorAngles: ResearchAngle[];
  keyTakeaways: string[];
}

export interface ResearchInput {
  topic: string;
  keyword?: string;
  niche?: string;
  referenceDoc?: ReferenceDoc;
  model?: string;
}

// ────────────────────────────────────────────────────────────────────────────
// Outline generation (ported from server/routers.ts:1006-1336)
// ────────────────────────────────────────────────────────────────────────────

export interface OutlineGenerateInput {
  keyword: string;
  contentType?: string;
  tone?: string;
  targetWordCount?: number;
  numSections?: number;
  numFaqs?: number;
  additionalInstructions?: string;
  targetLocation?: string;
  targetAudience?: string;
  outputFormat?: "html" | "plaintext";
  manualLinks?: ManualLink[];
  sitePageUrls?: string[];
  autoLinkCount?: number;
  secondaryKeywords?: string[];
  brandVoice?: BrandVoice;
  icp?: ICP;
  research?: ResearchFindings;
  referenceDoc?: ReferenceDoc;
  model?: string;
}

export interface ManualLink {
  url: string;
  anchorText: string;
}

export interface BrandVoice {
  name: string;
  /** "PRIMARY:trait1,trait2|SUPPORTING:trait3,trait4" or legacy comma-separated */
  toneTraits?: string;
  perspective?: "first" | "second" | "third";
  sentenceStyle?: "short" | "mixed" | "detailed";
  writingStyleSample?: string;
  /** "PRESETS:id1,id2|CUSTOM:text" or legacy text */
  avoidList?: string;
}

export interface ICPDemographics {
  ageRange?: string;
  location?: string;
  income?: string;
  education?: string;
  occupation?: string;
  other?: string;
}

export interface ICP {
  name: string;
  description?: string;
  demographics?: ICPDemographics;
  painPoints?: string[];
  goals?: string[];
  objections?: string[];
  decisionTriggers?: string[];
  trustSignals?: string[];
  contentPreferences?: string[];
  searchBehavior?: string;
}

export interface CTA {
  content: string;
  placement?: string;
  buttonText?: string;
  url?: string;
}

export interface ReferenceDoc {
  name: string;
  content: string;
}

export interface GenerateInput {
  outline: Outline;
  /** Target word count (default 2000) */
  targetWordCount?: number;
  /** Tone string passed into the prompt (default "a professional and informative") */
  tone?: string;
  /** "html" | "plaintext" — default html */
  outputFormat?: "html" | "plaintext";
  /** Free-form extra instructions appended to the system prompt */
  additionalInstructions?: string;
  targetLocation?: string;
  targetAudience?: string;
  /** Manual internal links — MUST be included by the LLM */
  manualLinks?: ManualLink[];
  /** Resolved site URLs (e.g. parsed from sitemaps) — LLM picks from this list only */
  sitePageUrls?: string[];
  /** Max number of internal links auto-picked from sitePageUrls (default 5) */
  autoLinkCount?: number;
  /** Minimum guaranteed internal links from sitePageUrls (default 3) */
  minInternalLinks?: number;
  /** Secondary keywords / LSI terms to weave naturally */
  secondaryKeywords?: string[];
  /** Brand voice configuration */
  brandVoice?: BrandVoice;
  /** Ideal customer profile */
  icp?: ICP;
  /** Call-to-action template */
  cta?: CTA;
  /** Reference document to ground facts in */
  referenceDoc?: ReferenceDoc;
  /** Phrases the LLM must never produce */
  bannedPhrases?: string[];
  /** Model override (default claude-sonnet-4-20250514, matching original) */
  model?: string;
  /** Max tokens (default 8192, matching original) */
  maxTokens?: number;
}

export interface GenerateOutput {
  title: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  wordCount: number;
  model: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}
