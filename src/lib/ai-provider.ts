import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

export type AIProviderName = "gemini" | "groq";

export interface ProviderCandidate {
  name: AIProviderName;
  modelId: string;
  model: LanguageModel;
}

export const AI_UNAVAILABLE_MESSAGE =
  "The AI assistant is temporarily unavailable. Please try again in a moment.";

/**
 * Returns configured AI providers in priority order:
 * 1. Primary: Google Gemini (`GOOGLE_GENERATIVE_AI_API_KEY`, default `gemini-2.5-flash`)
 * 2. Fallback: Groq OpenAI-compatible (`GROQ_API_KEY`, default `llama-3.3-70b-versatile`)
 */
export function getProviderCandidates(): ProviderCandidate[] {
  const candidates: ProviderCandidate[] = [];

  const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    candidates.push({
      name: "gemini",
      modelId,
      model: google(modelId),
    });
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const groq = createOpenAICompatible({
      name: "groq",
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
    });
    const modelId = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
    candidates.push({
      name: "groq",
      modelId,
      model: groq(modelId),
    });
  }

  return candidates;
}

/**
 * Checks whether an error from the primary provider warrants failing over to the backup provider
 * (rate limits 429, quota exhaustion, timeouts, transient 5xx, or network errors).
 */
export function isRetryableProviderError(error: unknown): boolean {
  if (!error) return false;

  const statusCode =
    (error as { statusCode?: number; status?: number }).statusCode ??
    (error as { status?: number }).status;

  if (typeof statusCode === "number") {
    if (statusCode === 429 || statusCode === 408 || statusCode >= 500) {
      return true;
    }
    // Auth/key issue on one provider should still fall back to the other provider
    if (statusCode === 401 || statusCode === 403) {
      return true;
    }
  }

  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`.toLowerCase()
      : String(error).toLowerCase();

  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("resource_exhausted") ||
    message.includes("overloaded") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("etimedout") ||
    message.includes("econnreset") ||
    message.includes("fetch failed") ||
    message.includes("500") ||
    message.includes("502") ||
    message.includes("503") ||
    message.includes("504") ||
    message.includes("api key")
  );
}

/**
 * Runs an async AI call against the primary provider, automatically retrying once with the
 * fallback provider on rate-limit, quota, timeout, or 5xx errors.
 */
export async function runWithProviderFallback<T>(
  operation: (candidate: ProviderCandidate) => Promise<T>
): Promise<{ result: T; provider: AIProviderName }> {
  const candidates = getProviderCandidates();

  if (candidates.length === 0) {
    throw new Error(AI_UNAVAILABLE_MESSAGE);
  }

  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    try {
      const result = await operation(candidate);
      return { result, provider: candidate.name };
    } catch (error) {
      lastError = error;
      const hasFallback = i < candidates.length - 1;
      console.error(
        `[ai-provider] ${candidate.name} (${candidate.modelId}) failed:`,
        error instanceof Error ? error.message : error
      );
      if (!hasFallback || !isRetryableProviderError(error)) {
        break;
      }
      console.warn(`[ai-provider] Falling back to ${candidates[i + 1].name}...`);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(AI_UNAVAILABLE_MESSAGE);
}
