export interface BrandVoice {
  name?: string;
  toneTraits?: string;
  perspective?: "first" | "second" | "third";
  sentenceStyle?: "short" | "mixed" | "detailed";
  avoidList?: string;
  writingStyleSample?: string;
}

export interface ICP {
  name?: string;
  description?: string;
  demographics?: {
    ageRange?: string;
    location?: string;
    education?: string;
    income?: string;
    occupation?: string;
  };
  painPoints?: string[];
  goals?: string[];
  objections?: string[];
}

export interface OutlineSection {
  id: string;
  heading: string;
  type: "h2" | "h3";
  points?: string[];
  wordCount?: number;
  subSections?: OutlineSection[];
}

export interface Outline {
  title: string;
  keyword: string;
  sections: OutlineSection[];
}

export interface PipelineConfig {
  keyword: string;
  contentType?: string;
  tone?: string;
  targetWordCount?: number;
  numSections?: number;
  numFaqs?: number;
  outputFormat?: string;
  targetLocation?: string;
  secondaryKeywords?: string[];
  brandVoice?: BrandVoice;
  icp?: ICP;
  bannedPhrases?: string[];
  autoLinkCount?: number;
  runResearch?: boolean;
}

export interface ArticleResult {
  title: string;
  metaTitle: string;
  metaDescription: string;
  wordCount: number;
  model: string;
  content: string;
  usage: { inputTokens: number; outputTokens: number };
}
