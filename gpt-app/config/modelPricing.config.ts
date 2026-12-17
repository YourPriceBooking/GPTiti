// OpenAI Standard, short context, USD per million uncached tokens (2026-12-17).
// See the individual model references at https://developers.openai.com/api/docs/models/<modelId>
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
// Medium is adaptive, not a price multiplier. Use an explicit comparison
// scenario, not a measured average or a change to the server's effort.
// The reasoning allowance is illustrative, from the usage example at
// https://developers.openai.com/api/docs/guides/reasoning/#managing-the-context-window
const REPLY_TOKENS = 300;
const MEDIUM_REASONING_TOKENS = 1_024;
const EXAMPLE_OUTPUT = REPLY_TOKENS + MEDIUM_REASONING_TOKENS;
const INPUT_PER_IMAGE = 630; // Retain the composer's rough image allowance.

export const REQUEST_COST_DETAIL =
  "Example: " + REPLY_TOKENS + " reply tokens and " +
  MEDIUM_REASONING_TOKENS.toLocaleString("en-US") + " reasoning tokens.";
export const REQUEST_COST_NOTE =
  "Prices are estimates for a 30-word English prompt at Medium reasoning effort. " +
  REQUEST_COST_DETAIL + " Actual costs vary with the conversation, files and reply length.";

export function modelSupportsEstimate(model: string): boolean {
  return Object.hasOwn(rates, model);
}

// This is a comparison, not a reservation or a limit on the actual reply.
// Add both costs before rounding up to whole TITI, as in finalizeCharge.
function estimateTiti(model: string, inputTokens: number): number | null {
  if (!modelSupportsEstimate(model)) return null;
  const price = rates[model];
  const cost = inputTokens * price.input + EXAMPLE_OUTPUT * price.output;
  return Math.ceil((cost * TITI_PER_USD) / 1_000_000);
}

export function requestExampleTiti(model: string): number | null {
  const cost = estimateTiti(model, EXAMPLE_INPUT);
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

export function getEstimatedTokens(
  model: string,
  charCount: number,
  imageCount: number,
): number | null {
  // Match the backend's rough text count; charge the example reply only once.
  const input = Math.ceil(Math.max(0, charCount) / 4) + Math.max(0, imageCount) * INPUT_PER_IMAGE;
  return input > 0 && Number.isFinite(input) ? estimateTiti(model, input) : null;
}
