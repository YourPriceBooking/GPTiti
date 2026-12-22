import type { Comparison } from "../comparisons";

const astra55: Comparison = {
  models: ["gpt-6-3-astra", "gpt-5-5"],
  topic: "Debugging and UI development",
  headline: "GPT-6.3 Astra vs GPT-5.5 for debugging and UI development",
  meta: {
    title: "GPT-6.3 Astra vs GPT-5.5 for Coding and UI | GPTiTi",
    desc: "Decide between GPT-5.5 and GPT-6.3 Astra for multi-file debugging, refactoring and UI work. Try a race condition and a keyboard test with expected results.",
  },
  answer: "Start with GPT-5.5 for a reproducible bug or a refactor with a clear contract and several callers. Try GPT-6.3 Astra when the fix also has to match a visual reference, handle several screen sizes or fit an existing interaction pattern. Evaluate the patch on the behavior that must stay intact.",
  rows: [
    ["Good first task", "Turn a design into an accessible, working component", "Trace a regression through an existing code path"],
    ["Useful context", "A mockup, an existing component and expected states", "A failing test, relevant callers and the old contract"],
    ["Review risk", "A polished happy path can hide a broken interaction", "A correct local edit can change a shared contract"],
  ],
  decisions: [
    {
      title: "Choose by the part of the problem you can reproduce",
      body: "A search box sometimes shows results for the previous query. If you have two request IDs, their completion order and the handler that updates the list, ask GPT-5.5 for a regression test before a fix. That gives you a repeatable way to reject a patch that only makes the bug less frequent.",
    },
    {
      title: "Add a visual reference when interaction design matters",
      body: "If the same search box also needs a mobile layout, a loading state and keyboard navigation, give Astra the current component and a reference screen. Specify what the user should see while waiting and what happens when the query is cleared. Ask which existing styles and components the patch reuses. A visually accurate replacement can still discard focus or erase typed text.",
    },
    {
      title: "Review the smallest change that meets the contract",
      body: "Give each model a list of files it may change. Ask it to identify any change outside those files before writing code. Check for new dependencies, renamed props and altered return values. A short diff is helpful only if the original failure is covered by a test.",
    },
  ],
  evidence: "OpenAI’s GPT-5.5 release describes debugging across large systems and reports a 58.6% score on SWE-Bench Pro Public, a software issue resolution evaluation. Its GPT-6.3 Astra release highlights interface design, following project conventions and recovering from failed tests. Those findings address different questions. A website preference score cannot establish which model will fix your regression.",
  costNote: "At Medium, the Astra estimate is about a third higher than the GPT-5.5 estimate. The gap changes with the input and output mix. Include time spent adapting generated code to your project. A patch that uses existing components and passes the tests on the first attempt may be cheaper to finish even if its first response costs more.",
  examples: [
    {
      title: "Reproduce a search race without a timer",
      prompt: "Typing ca starts request A. Typing cat starts B. B resolves first with cat results. A resolves last and overwrites them. Each handler currently calls setResults when it resolves. Propose a minimal fix and a deterministic test that also covers clearing the input before A resolves.",
      expected: "Associate each request with a sequence number. Only the latest number can update results. Clearing the input must invalidate older numbers too. In the test, resolve B before A using controlled promises and assert that the cat results stay visible.",
      check: "For a second test, clear the field with A still pending. The results must stay empty after A completes. A delay or debounce alone cannot guarantee response order. Check error and loading updates for the same race.",
    },
    {
      title: "Preserve a filter panel’s keyboard behavior",
      prompt: "Our desktop filter panel opens beside the results. On mobile it becomes a modal dialog. The draft filter must survive a resize. Describe the focus and state rules for opening, resizing, pressing Escape and reopening. Apply commits a draft. Cancel and Escape discard it.",
      expected: "Keep the draft outside the layout that changes on resize. On mobile, focus moves inside the dialog and stays there while it is open. Escape discards the draft, closes the dialog and restores focus to the trigger. Reopening shows the last applied filters.",
      check: "Change a filter, resize before applying, then cancel. Check that the draft survives the resize and disappears after cancellation. Repeat with Apply. The desktop panel should allow focus to move back to the results.",
    },
  ],
  faq: [
    { question: "Which model should I try for a large refactor?", answer: "If the public interface is fixed and you have representative callers, start with GPT-5.5. For a redesign that changes the user journey as well as the implementation, try Astra on one complete interaction before expanding the scope." },
    { question: "Can either model verify my whole repository from a snippet?", answer: "A snippet only shows part of the contract. Include the relevant imports, caller and failing test. Run the patch in your own checkout and share the actual output if the next step depends on it." },
    { question: "How do I compare two code reviews fairly?", answer: "Give both models the same diff and ask for the affected line, reproduction and consequence of each finding. Count verified defects and false alarms separately. More comments do not necessarily mean a better review." },
  ],
};

export default astra55;
