import Anthropic from "@anthropic-ai/sdk";

export interface CallClaudeInput {
  system: string;
  user: string;
  model?: string;
  maxTokens?: number;
  /** When provided, instructs the model to respond with raw JSON only and appends the schema hint to the system prompt. */
  jsonSchemaHint?: unknown;
}

export interface CallClaudeResult {
  text: string;
  model: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

const DEFAULT_MODEL = "claude-sonnet-4-20250514";
const DEFAULT_MAX_TOKENS = 8192;
const MAX_RETRIES = 3;

/**
 * Single-shot Claude call with the same retry behaviour as the original
 * server/claude.ts invokeClaudeLLM (exponential backoff on 429/500/503/529).
 */
export async function callClaude(input: CallClaudeInput): Promise<CallClaudeResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set in the environment");
  }

  const client = new Anthropic({ apiKey });
  const model = input.model || DEFAULT_MODEL;
  const maxTokens = input.maxTokens ?? DEFAULT_MAX_TOKENS;

  let system = input.system;
  if (input.jsonSchemaHint) {
    const schemaHint = JSON.stringify(input.jsonSchemaHint, null, 2);
    system += `\n\nIMPORTANT: You MUST respond with ONLY valid JSON matching this schema — no markdown code fences, no explanation:\n${schemaHint}`;
  }

  let lastError: unknown;
  let response: Anthropic.Message | undefined;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      response = await client.messages.create({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: input.user }],
      });
      break;
    } catch (err: any) {
      lastError = err;
      const status = err?.status ?? err?.statusCode ?? err?.error?.status;
      const isRetryable =
        [429, 500, 503, 529].includes(status) ||
        (typeof err?.message === "string" &&
          /overloaded|rate.?limit|too many|capacity|server error/i.test(err.message));

      if (!isRetryable || attempt === MAX_RETRIES) throw err;

      const delay = Math.pow(2, attempt + 1) * 1000;
      console.warn(
        `[Claude] Retryable error (status=${status}), attempt ${attempt + 1}/${MAX_RETRIES}, retrying in ${delay}ms…`,
      );
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  if (!response) throw lastError || new Error("Claude API call failed after retries");

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");

  return {
    text,
    model: response.model,
    usage: {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    },
  };
}
