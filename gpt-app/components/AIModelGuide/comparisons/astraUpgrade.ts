import type { Comparison } from "../comparisons";

const astraUpgrade: Comparison = {
  models: ["gpt-6-astra", "gpt-6-3-astra"],
  topic: "Reasoning, implementation and cost",
  headline: "GPT-6 Astra vs GPT-6.3 Astra for complex reasoning and implementation",
  meta: {
    title: "GPT-6 Astra vs GPT-6.3 Astra — Should You Switch? | GPTiTi",
    desc: "Compare GPT-6 Astra and GPT-6.3 Astra on reasoning, code and cost. Check a purchasing decision and a Python inventory update against worked answers.",
  },
  answer: "Start with GPT-6.3 Astra for a new project. Its example cost is 20% lower, and it can help turn a rule into working code and tests. Keep GPT-6 Astra as a reference if you already use it to solve problems with competing constraints. Before switching, check whether the new model can explain why a tempting alternative fails.",
  rows: [
    ["When to try it", "Recheck a difficult decision with a familiar method", "Implement a rule and test what happens if a step fails"],
    ["What to provide", "Allowed choices, fixed costs and exceptions", "The rule, an input sample and the required failure behavior"],
    ["What to verify", "A valid solution might still cost more than another one", "An invalid batch must leave the original data intact"],
  ],
  decisions: [
    {
      title: "When the hard part is proving a choice is best",
      body: "A supplier with the lowest unit price might sell only full packs and charge a setup fee. If GPT-6 Astra already handles your purchasing rules, save a case where the cheapest order uses two suppliers. Ask each model to list the combinations it considered and justify where it stopped. A correct total for one order leaves the question of optimality open.",
    },
    {
      title: "When a decision becomes a repeatable process",
      body: "Try GPT-6.3 Astra when a rule has to survive several steps in an existing system. For an inventory import, specify when to group entries, when to validate totals and what to return on failure. Share a function that already follows your project’s conventions. Run the proposed tests locally and send back any failing input alongside the expected result.",
    },
    {
      title: "How to decide whether to migrate an existing workflow",
      body: "Keep a normal case, a case on the boundary and a case that should be rejected. Hide the accepted answers during the comparison. Record whether each model gets the decision right and how many corrections it takes. If the newer model changes a decision, check which rule caused the difference before replacing the old workflow.",
    },
  ],
  evidence: "OpenAI reports 97.6% for GPT-6 Astra on FrontierMath Tier 4 (v2), using the best score across the effort settings it tested. That result measures advanced mathematics. The GPT-6.3 Astra model reference highlights following project conventions, checking work and changing approach after a failed check. Neither source establishes which model will handle your particular business rules more accurately.",
  costNote: "The example drops from 6,660 to 5,328 TITI, a saving of 1,332 TITI per request. Five requests with GPT-6.3 Astra would cost the same as four with GPT-6 Astra at those fixed lengths. GPTiTi currently uses medium reasoning effort for GPT-6 Astra and low for GPT-6.3 Astra. Count every follow-up when comparing the cost of a completed task.",
  examples: [
    {
      title: "Find the cheapest mix of full packs",
      prompt: "I need at least 42 boxes. A sells packs of 8 for $11 with a single $9 fee if I order from A. B sells packs of 5 for $8 with no fee. I can mix suppliers and keep spare boxes. Find the cheapest order and show why no other combination costs less.",
      expected: "Buy four packs from A and two from B. That gives 32 + 10 = 42 boxes for $44 + $9 + $16 = $69. For each count of A packs from zero through six, buy just enough B packs to cover the shortfall. The B counts are 9, 7, 6, 4, 2, 1 and 0. The corresponding totals are $72, $76, $79, $74, $69, $72 and $75. Six A packs already cover the order, so buying more can only raise the cost.",
      check: "Raise A’s fee to $12. The mixed order now ties nine B packs at $72. A model that still names a single winner has missed the tie.",
    },
    {
      title: "Apply inventory changes as one batch",
      prompt: "Write a Python function apply_batch(stock, changes). Stock maps product IDs to nonnegative integer counts. Changes are pairs of ID and integer adjustment. Return a new dictionary. Reject unknown IDs and negative final counts with ValueError. Only the final totals matter. Test stock A=3, B=1 with changes A−4, B+2, A+1. Test both failure cases and show that the original stock stays unchanged.",
      expected: "A ends at 3 − 4 + 1 = 0 and B ends at 1 + 2 = 3. Check each ID as it arrives, then validate the totals after applying all adjustments to a copy.",
      code: `def apply_batch(stock, changes):
    result = stock.copy()
    for product, delta in changes:
        if product not in stock:
            raise ValueError(product)
        result[product] += delta
    if any(qty < 0 for qty in result.values()):
        raise ValueError("Negative final count")
    return result

stock = {"A": 3, "B": 1}
changes = [("A", -4), ("B", 2), ("A", 1)]
assert apply_batch(stock, changes) == {"A": 0, "B": 3}
assert stock == {"A": 3, "B": 1}
for invalid in [[("A", 1), ("C", 2)], [("A", 1), ("B", -2)]]:
    try:
        apply_batch(stock, invalid)
    except ValueError:
        pass
    else:
        raise AssertionError(invalid)
    assert stock == {"A": 3, "B": 1}`,
      check: "Reverse the valid changes. The final counts must stay the same. A solution that rejects the first temporary shortage will accept only one order of the same adjustments.",
    },
  ],
  faq: [
    { question: "Why does the older GPT-6 Astra cost more?", answer: "The original Astra has higher input and output rates. A higher rate alone says little about accuracy on a specific problem. Compare the total spent on answers that pass the same checks." },
    { question: "Is GPT-6.3 Astra better for math?", answer: "Test the kind of math you actually use. For optimization, ask for a feasible answer, the cost and a reason that rules out cheaper alternatives. A benchmark on advanced math cannot settle that comparison for you." },
    { question: "How can I move a long Astra task to a new chat?", answer: "Bring the original rules, confirmed decisions and one example that previously failed. Include the source data for any calculation you want checked independently. Ask the new model to reproduce the accepted example before adding a new requirement." },
  ],
};

export default astraUpgrade;
