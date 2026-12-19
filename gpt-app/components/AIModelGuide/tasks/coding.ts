import type { TaskGuide } from "./types";

const coding: TaskGuide = {
  slug: "best-ai-model-for-coding",
  headline: "Best AI Model for Coding",
  shortName: "Coding",
  meta: {
    title: "Best AI Model for Coding and Debugging | GPTiTi",
    desc: "Compare GPT-6.3 Astra, GPT-6.2 Astra, GPT-5.5 and GPT-6.2 Sol for coding. Test a Python port and a pagination bug, then compare the cost of a working fix.",
  },
  answer: "Start with GPT-6.3 Astra for a change that crosses several parts of an application. For a single function with a clear failing test, try GPT-6.2 Sol first. GPT-5.5 is a useful choice for tracking down a regression, while GPT-6.2 Astra can help you review a proposed design against an existing specification.",
  picks: [
    {
      model: "gpt-6-3-astra",
      task: "Port code or extend an app",
      caution: "A clean rewrite can change edge cases",
      advice: "Give Astra the original function, examples from real callers and one neighboring file that shows your project’s conventions. Ask for a test that runs the same inputs against both versions. When moving between languages, include negatives, empty inputs and boundary values. A successful build will miss differences in rounding or string handling.",
    },
    {
      model: "gpt-6-2-astra",
      task: "Review a design against requirements",
      caution: "A missing requirement can become an assumption",
      advice: "For a new API endpoint, supply the response schema, two existing clients and a sample error. Ask Astra to map each requirement to the code that enforces it and the test that covers it. A blank cell in that review can reveal a missing decision, such as who owns the cursor when a list changes.",
    },
    {
      model: "gpt-5-5",
      task: "Trace a regression across files",
      caution: "A symptom can hide an earlier error",
      advice: "Share a passing case, the nearest failing case and the small part of the change history between them. Ask GPT-5.5 where the values first diverge. If the API drops a record, changing the component that renders the list will leave every other client with the same bug.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Make a focused fix with tests",
      caution: "Check what else calls the function",
      advice: "Give Sol the function signature, one failing input and a behavior that must remain unchanged. Ask for a minimal patch and a regression test. If the proposed edit starts changing callers, pause and check the shared contract before widening the patch.",
    },
  ],
  evidence: "OpenAI’s GPT-6.3 Astra release reports a score of 89.6% on the Vals AI Code Migration benchmark, which tests whether a rewrite preserves behavior across languages. The GPT-6.2 release reports that Sol came within half a point of Astra on FrontierCode 2.0 at maximum reasoning effort. Those tests cover different jobs. Neither score predicts the chance of a particular patch passing your test suite.",
  costNote: "The fixed example puts four Sol requests at the same cost as one request to either Astra version. A real debug session can include a long trace in every follow-up. Compare the TITI spent until the patch passes, and record how many files you had to review.",
  examples: [
    {
      title: "Port Python time arithmetic to JavaScript",
      prompt: "Port Python’s divmod(seconds, 60) to a JavaScript function splitTime(seconds) that returns [minutes, remainder]. Inputs are integer offsets between −3600 and 3600. Preserve Python behavior for negatives. Show tests for −61, −60, −1, 0 and 61.",
      expected: "For −1 second the result is [−1, 59]. Floor division gives the minute at or before the offset. Subtracting that minute in seconds leaves a remainder between 0 and 59.",
      code: `function splitTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return [minutes, seconds - minutes * 60];
}

for (const [s, m, r] of [
  [-61, -2, 59], [-60, -1, 0],
  [-1, -1, 59], [0, 0, 0], [61, 1, 1]
]) {
  const [actualM, actualR] = splitTime(s);
  if (actualM !== m || actualR !== r) {
    throw new Error("Failed at " + s);
  }
}`,
      check: "Try −59 as a hidden case. It should return [−1, 1]. Using JavaScript’s % operator alone can leave a negative remainder.",
    },
    {
      title: "Find the missing row between pages",
      prompt: "A fixed list is sorted by score descending, then unique numeric ID ascending. The (score, ID) pairs are (9, 1), (8, 2), (8, 3), (7, 4). The page size is two. Our next-page filter is score < lastScore. Explain which row vanishes, give a corrected predicate and specify the expected second page.",
      expected: "The filter skips ID 3 because its score ties the last row of page one. Store both cursor values. Use (score < lastScore) OR (score = lastScore AND id > lastId). Page two should contain IDs 3 and 4 in that order.",
      check: "Give all four rows a score of 8 and rerun both pages. Each ID should appear once. A change to score <= lastScore alone repeats rows.",
    },
  ],
  faq: [
    { question: "Which model should I try for frontend development?", answer: "Try GPT-6.3 Astra with a screenshot, an existing component and the required keyboard behavior. Use Sol for an isolated styling fix that you can reproduce at a specific screen width." },
    { question: "How do I check AI-generated code before merging?", answer: "Run the new regression test on the old code first. Confirm it fails for the expected reason, apply the patch and run the surrounding tests. Review any changes to dependencies or public interfaces separately." },
    { question: "What should I share when the repository is large?", answer: "Start with the failing test, the first relevant stack frame and the code that produces its input. Remove credentials and private records. Add the next caller only if it changes the diagnosis." },
  ],
};

export default coding;
