import type { Comparison } from "../comparisons";

const astraSol: Comparison = {
  models: ["gpt-6-3-astra", "gpt-6-2-sol"],
  topic: "Coding on a budget",
  headline: "GPT-6.3 Astra vs GPT-6.2 Sol for coding on a budget",
  meta: {
    title: "GPT-6.3 Astra vs GPT-6.2 Sol — Coding Costs | GPTiTi",
    desc: "When is Astra worth four times the example cost of Sol? Compare a small feature and a bug across services, with test cases and a TITI cost breakdown.",
  },
  answer: "Use GPT-6.2 Sol for a routine feature when you can describe a passing test in one sentence. Choose GPT-6.3 Astra first when the hard part is finding which part of the system broke. Astra costs four times as much in the fixed example below. That makes the boundary between a known fix and an open investigation worth identifying.",
  rows: [
    ["Good first task", "Trace an inconsistent order across services", "Implement a clear sorting or filtering rule"],
    ["What to supply", "One failed trace, one successful trace and the data contract", "A function, a sample input and the expected result"],
    ["Common pitfall", "Rewriting several services before isolating the failure", "Fixing the visible symptom while an upstream rule stays wrong"],
  ],
  decisions: [
    {
      title: "Use Sol when you know the rule",
      body: "Suppose a list needs to keep pinned items above recent ones. You can write the expected order before seeing any code. Give Sol the comparator and three or four rows that distinguish the competing rules. Ask for a minimal change, then run it on an empty list, tied timestamps and a list with no pins.",
    },
    {
      title: "Use Astra when you need to locate the fault",
      body: "If the list is correct until a refresh, the issue could be in the write, the saved value, the API response or the client cache. Give Astra the same item ID at each step. Ask for the first inconsistency, two possible causes and one observation that separates them. Once you know which layer owns the defect, a smaller follow-up can be enough.",
    },
    {
      title: "When to switch during a task",
      body: "Treat a failed test as evidence. If Sol missed an explicit condition, return the failing input and expected output. If the attempted fix breaks a different screen or exposes a missing contract, start an investigation with Astra. Carry over the original requirement and trace so that the next answer can question the previous diagnosis.",
    },
  ],
  evidence: "OpenAI’s model selection guide recommends GPT-6.2 Sol for everyday development and GPT-6.3 Astra for tasks such as tracing a bug through several services. In GPTiTi, Sol uses medium reasoning effort and 6.3 Astra uses low. The model name alone cannot predict which answer will need fewer rounds of review.",
  costNote: "At this fixed length, four Sol requests cost as much as one Astra request. A real follow-up can include the earlier conversation and a long failure log. Record the total for the initial answer, the fixes and the final successful check. If a cheap patch takes an extra hour to verify, include that time in your decision.",
  examples: [
    {
      title: "Test a sorting rule with a tie",
      prompt: "Write a JavaScript function that returns a new array. Pinned rows come first. Within each group, sort by descending updated time and preserve the original order on ties. Input in order is A (unpinned, 12), B (pinned, 8), C (pinned, 8), D (unpinned, 14). Give the expected order and a test for mutation.",
      expected: "The order is B, C, D, A. The function below takes a boolean pinned field and a numeric updated field. It sorts a copy, keeping the original order when the comparison returns zero.",
      code: `function sortRows(rows) {
  return [...rows].sort((a, b) =>
    Number(b.pinned) - Number(a.pinned) ||
    b.updated - a.updated
  );
}

const rows = [
  { id: "A", pinned: false, updated: 12 },
  { id: "B", pinned: true, updated: 8 },
  { id: "C", pinned: true, updated: 8 },
  { id: "D", pinned: false, updated: 14 }
];
const ids = list => list.map(r => r.id).join("");
const result = sortRows(rows);
console.assert(result !== rows);
console.assert(ids(rows) === "ABCD");
console.assert(ids(result) === "BCDA");`,
      check: "Swap B and C in the input and rerun the test. Their output order must swap too. This catches an accidental alphabetical tie-breaker even if the original example passed.",
    },
    {
      title: "Find the missing evidence in a stale read",
      prompt: "For order 42 a write returns status shipped at version 8. The next GET returns packed at version 7. A later GET returns shipped at version 8. The UI displays each GET exactly. Name two possible causes, where the first mismatch is visible, and the next diagnostic check. Avoid assuming which service is at fault.",
      expected: "The first GET is older than the acknowledged write. A cached response or a lagging read replica could both explain it. Capture the cache result and the version returned by the origin for the same request.",
      check: "A stale cache hit with a current origin points toward caching. A stale response from the origin on a cache miss calls for checking which replica served it. Simply forcing the UI to say shipped can hide a deeper problem.",
    },
  ],
  faq: [
    { question: "Which model should I use for a pull request review?", answer: "Start with Sol for a compact diff with clear expected behavior. Use Astra when the change affects shared state, several services or a migration that must work with two client versions. Give both the relevant callers." },
    { question: "Is four times the example price a fourfold quality gain?", answer: "No. The ratio comes from the rates for a fixed amount of input and output. Count passing tests, valid findings and false alarms separately." },
    { question: "Can I use Sol and Astra on the same bug?", answer: "Yes. Ask Sol for the smallest failing test, run it, then give Astra the original report, the test and the actual output in a new chat. Include the relevant source excerpts again so the second model has the evidence." },
  ],
};

export default astraSol;
