import { effortLabel, type ReasoningEffort } from "../lib/chat/reasoning";

// OpenAI Standard, short context, USD per million uncached tokens (2026-12-17).
// Source: OpenAI's individual model references.
// The public GPTiTi catalog exposes enabled IDs, not the billing rates. Its
// legacy "tokens" values are display samples, not input/output prices.
type Rates = { input: number; output: number };
const rates: Record<string, Rates> = {
  "gpt-6.3-astra": { input: 8, output: 40 },
  "gpt-6.2-astra": { input: 8, output: 40 },
  "gpt-6-astra": { input: 10, output: 50 },
  "gpt-5.5": { input: 5, output: 30 },
  "gpt-5.4": { input: 2.5, output: 15 },
  "gpt-6.2-sol": { input: 2, output: 10 },
  "gpt-6.1-sol": { input: 2, output: 10 },
  "gpt-6.1-terra": { input: 1, output: 5 },
  "gpt-5.4-mini": { input: 0.75, output: 4.5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
};

const TITI_PER_USD = 100_000;
const EXAMPLE_INPUT = 40; // 30 English words ≈ 40 input tokens.
// Illustrative output volumes for comparing the same draft. Actual reasoning
// adapts to the task. These values never set API limits, reservations or charges.
const REPLY_TOKENS = 300;
const REASONING_EXAMPLES: Record<ReasoningEffort, number> = {
  none: 0, low: 256, medium: 1_024, high: 2_048, xhigh: 4_096, max: 8_192,
};
const INPUT_PER_IMAGE = 630; // Retain the composer's rough image allowance.

export function requestCostDetail(effort: ReasoningEffort, locale = "en"): string {
  const reasoning = REASONING_EXAMPLES[effort].toLocaleString("en-US");
  return locale === "uk"
    ? `Приклад для відповіді на ${REPLY_TOKENS} токенів. На міркування закладено ${reasoning} токенів.`
    : `Example: ${REPLY_TOKENS} reply tokens and ${reasoning} reasoning tokens.`;
}

export const REQUEST_COST_DETAIL = requestCostDetail("medium");
export const REQUEST_COST_NOTE =
  "Prices are estimates for a 30-word English prompt at Medium reasoning effort. " +
  REQUEST_COST_DETAIL + " Actual costs vary with the conversation, files and reply length.";

export function modelSupportsEstimate(model: string): boolean {
  return Object.hasOwn(rates, model);
}

// This is a comparison, not a reservation or a limit on the actual reply.
// Add both costs before rounding up to whole TITI, as in finalizeCharge.
function estimateTiti(model: string, inputTokens: number, effort: ReasoningEffort): number | null {
  if (!modelSupportsEstimate(model) || !Object.hasOwn(REASONING_EXAMPLES, effort)) return null;
  const price = rates[model];
  const outputTokens = REPLY_TOKENS + REASONING_EXAMPLES[effort];
  const cost = inputTokens * price.input + outputTokens * price.output;
  return Math.ceil((cost * TITI_PER_USD) / 1_000_000);
}

export function requestExampleTiti(model: string): number | null {
  const cost = estimateTiti(model, EXAMPLE_INPUT, "medium");
  if (cost === null) return null;
  // Round these catalog examples only. Draft estimates keep their full precision.
  if (model === "gpt-6.1-terra" || model === "gpt-6-astra") {
    return Math.round(cost / 100) * 100;
  }
  return cost;
}

export function requestCostLabel(model: string): string {
  const cost = requestExampleTiti(model);
  return cost === null ? "Estimate unavailable" : `≈ ${cost.toLocaleString("en-US")} TITI`;
}

// The slider compares the same short prompt at each server-enabled level.
// Its Medium stop must match the rounded catalog price on the card.
export function catalogEffortPrices(model: string, efforts: readonly ReasoningEffort[]) {
  return efforts.flatMap(effort => {
    const amount = effort === "medium" ? requestExampleTiti(model) : estimateTiti(model, EXAMPLE_INPUT, effort);
    return amount === null ? [] : [{ effort, amount }];
  });
}

export function getEstimatedTokens(
  model: string,
  charCount: number,
  imageCount: number,
  effort: ReasoningEffort = "medium",
): number | null {
  // Match the backend's rough text count; charge the example reply only once.
  const input = Math.ceil(Math.max(0, charCount) / 4) + Math.max(0, imageCount) * INPUT_PER_IMAGE;
  return input > 0 && Number.isFinite(input) ? estimateTiti(model, input, effort) : null;
}

// The effort picker compares a short prompt before the user starts a draft.
export function effortExampleTiti(
  model: string, effort: ReasoningEffort, charCount: number, imageCount: number,
): number | null {
  return charCount === 0 && imageCount === 0
    ? estimateTiti(model, EXAMPLE_INPUT, effort)
    : getEstimatedTokens(model, charCount, imageCount, effort);
}

// Preserve the server's available stops and the composer's precise draft prices.
export function composerEffortPrices(
  model: string, efforts: readonly ReasoningEffort[], charCount: number, imageCount: number,
) {
  return efforts.flatMap(effort => {
    const amount = effortExampleTiti(model, effort, charCount, imageCount);
    return amount === null ? [] : [{ effort, amount }];
  });
}

export function effortCostLabel(effort: ReasoningEffort, amount: number, locale = "en"): string {
  const level = effortLabel(effort, effort === "none" ? "en" : locale);
  const label = locale === "uk" ? `Приклад · ${level}` : `${level} example`;
  return `${label} · ≈ ${amount.toLocaleString("en-US")} TITI`;
}
