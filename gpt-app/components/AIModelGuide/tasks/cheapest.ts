import type { TaskGuide } from "./types";

const cheapest: TaskGuide = {
  slug: "cheapest-ai-models-compared",
  headline: "Cheapest AI Models Compared",
  shortName: "Lowest Cost",
  meta: {
    title: "Cheapest AI Models Compared in TITI | GPTiTi",
    desc: "Compare GPT-6 Luna, GPT-5.4 Mini, GPT-6.1 Terra and GPT-6.2 Sol. Estimate how far your TITI balance goes and check the cost of a usable answer.",
  },
  answer: "GPT-6 Luna has the lowest example cost of these four models. Try it first for repeated tasks with clear rules, such as tagging support tickets. For a code change, a chart or a plan with exceptions, the cheapest way to finish depends on how many corrections you need. Compare the total TITI spent to produce work you can use.",
  picks: [
    {
      model: "gpt-6-luna",
      task: "Tag messages or extract fields",
      caution: "Keep an option for uncertain cases",
      advice: "Give Luna a short list of labels and an example for each. Include a label for cases that need a person to decide. Before running a large batch, check similar messages with different meanings, such as a customer asking about cancellation and one explicitly requesting it.",
    },
    {
      model: "gpt-5-4-mini",
      task: "Fix a small, reproducible error",
      caution: "Limit the edit to the failing case",
      advice: "Mini is a useful step up when you need a small change in an existing formula or function. Paste the failing example, one passing example and the relevant lines. A smaller input makes the cost easier to control and the resulting change easier to check.",
    },
    {
      model: "gpt-6-1-terra",
      task: "Interpret a screenshot or chart",
      caution: "A cropped legend can change the answer",
      advice: "Try Terra when you would otherwise have to describe a complex screen by hand. Keep the labels and units in the image. Ask for just the values needed for your decision and check those cells against the original. If you already have clean text, test Luna on it before uploading the image.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Resolve exceptions across several steps",
      caution: "A long follow-up can repeat costly context",
      advice: "Give Sol a policy and a few exceptions that the simpler approach missed. Ask it to turn the exceptions into a decision table and run that table against a small set of known answers. You can then use the approved rules for routine messages and reserve more involved review for ambiguous ones.",
    },
  ],
  evidence: "OpenAI recommends Luna for repeatable jobs, Terra for visual interpretation and Sol for everyday work with several steps. Its GPT-5.4 Mini release highlights focused edits and debugging. These are starting points for a trial. The TITI figures below come from the GPTiTi catalog and describe one fixed example.",
  costNote: "The catalog rounds Terra’s Medium estimate to the nearest hundred TITI. Change the reasoning level above to see how many requests fit the same budget. For short replies, files and long conversations, use the charge shown under each answer to check actual spending.",
  examples: [
    {
      title: "Find expensive mistakes in a low-cost trial",
      prompt: "Label each message as CANCEL, QUESTION or REVIEW. Use CANCEL only for a direct request to cancel an identified order. Use QUESTION for a request for information. Use REVIEW if a cancellation request lacks an order ID. Return the four labels in order, one per line. A. Can I still cancel order K3? B. Please cancel order K4. C. Please cancel my order. D. What is the deadline for cancelling K5?",
      expected: "QUESTION\nCANCEL\nREVIEW\nQUESTION",
      check: "Only B asks to cancel an identified order. A and D contain an ID but ask for information. Try ten examples where the words are similar but the intent differs. Count how many labels a reviewer needs to correct.",
    },
    {
      title: "Calculate cost per accepted result",
      prompt: "In a sample run, workflow A used 1,000 TITI for first attempts and 600 TITI for retries, producing 16 accepted results. Workflow B used 1,710 TITI in total and produced 19 accepted results of the same quality. Which cost less per accepted result? How many accepted results would A need to beat B at the same spend?",
      expected: "A cost 1,600 ÷ 16 = 100 TITI per accepted result. B cost 1,710 ÷ 19 = 90 TITI. A would need at least 18 accepted results at the same spend to come in below 90 TITI each.",
      check: "At 17 accepted results A still costs about 94.12 TITI each. At 18 it costs about 88.89. These numbers illustrate the calculation. Substitute the charges and accepted outputs from your own trial.",
    },
  ],
  faq: [
    { question: "Is the cheapest model always the cheapest for a large batch?", answer: "Only if enough outputs pass your checks. Compare the same sample across models and include every retry. If a mistake requires manual repair, record the review time separately." },
    { question: "Why did a short follow-up cost more than my first message?", answer: "A follow-up can include earlier messages, attachments or a longer reply. Start a fresh chat when the next task is independent. Keep the existing chat when earlier context is essential to understanding it." },
    { question: "How do I estimate the cost of 100 requests?", answer: "Select 100 in the calculator. For a more representative estimate, run a few typical requests, divide the TITI spent by the number completed and multiply that average by 100. Keep text and image tasks separate if their costs differ." },
  ],
};

export default cheapest;
