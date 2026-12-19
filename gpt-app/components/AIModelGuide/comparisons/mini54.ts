import type { Comparison } from "../comparisons";

const mini54: Comparison = {
  models: ["gpt-5-4-mini", "gpt-5-4"],
  topic: "Code, spreadsheets and long documents",
  headline: "GPT-5.4 Mini vs GPT-5.4 for code, spreadsheets and long documents",
  meta: {
    title: "GPT-5.4 Mini vs GPT-5.4 — Quality and Cost | GPTiTi",
    desc: "Compare GPT-5.4 Mini and GPT-5.4 on focused edits, long documents and spreadsheet checks. See OpenAI results, TITI estimates and two practical tests.",
  },
  answer: "Use GPT-5.4 Mini when the whole task fits in one example, such as fixing a function or editing a paragraph. Choose GPT-5.4 when the answer depends on finding exceptions across a long document or reconciling numbers from several tables. The location of the evidence often matters more than the length of the answer.",
  rows: [
    ["Good first task", "Fix a formula with known inputs", "Reconcile a report across several sheets"],
    ["What to supply", "One function or passage and a passing example", "Source labels, definitions and every relevant exception"],
    ["Check first", "Boundary values and details lost in editing", "Whether each claim points to the right row or revision"],
  ],
  decisions: [
    {
      title: "A small fix with a clear expected result",
      body: "If a discount function rounds too early, give Mini the formula and an example where rounding changes the total. Specify whether rounding belongs at the line or invoice level. Once the corrected function passes the examples, you have a reason to stop. A longer explanation adds little to a patch you can already verify.",
    },
    {
      title: "A short answer hidden in a long document",
      body: "A one-line answer about a return window can depend on a general rule, a regional exception and a later correction. Ask GPT-5.4 to identify the controlling passage and the rule it replaces. When the question involves one clause you already located, give Mini that clause and the relevant definitions first.",
    },
    {
      title: "Spreadsheet analysis with a changing denominator",
      body: "Mini can explain a single formula if you provide the column meanings. Use the full model when one tab lists orders, another lists returned units and the report labels both as transactions. Ask it to state the unit of each column before calculating. Recalculate the answer in the sheet and check one row by hand.",
    },
  ],
  evidence: "OpenAI’s GPT-5.4 mini and nano announcement compares both models at xhigh reasoning effort. On SWE-Bench Pro Public, Mini scored 54.4% and GPT-5.4 scored 57.7%. On the MRCR v2 eight-needle retrieval task at 64K–128K tokens, the scores were 47.7% and 86.0%. The much wider gap in the second test matters when you have to find scattered details. These benchmark percentages do not predict the accuracy of an individual document review.",
  costNote: "At equal token counts GPT-5.4 costs about 3.3 times as much as Mini. Repeating a short edit can still be economical. When each retry needs the same long source, compare the total after every correction. Reducing the input helps only if the omitted passages cannot change the answer.",
  examples: [
    {
      title: "Recover the current rule from three revisions",
      prompt: "Policy A allows returns within 30 days. Update B reduces the window for clearance items to 14 days. Update C extends standard items to 45 days and says that all exceptions remain in force. How many days apply to a clearance item? Give the controlling update and explain why.",
      expected: "The window is 14 days under update B. Update C extends the standard period and preserves the clearance exception.",
      check: "A correct number without the supporting clause is hard to audit. Replace the last sentence of update C with “This replaces every earlier window with 45 days.” The answer should change to 45 days.",
    },
    {
      title: "Check the weighted return rate",
      prompt: "In rows 2 and 3, column B holds units sold and C holds units returned. Store A sold 40 and received 4 returns. Store B sold 160 and received 8 returns. Give an Excel formula for the combined return rate, the result and the reason a simple average is misleading. Show a blank when total sales are zero.",
      expected: 'Use =IF(SUM(B2:B3)=0,"",SUM(C2:C3)/SUM(B2:B3)) and format the result as a percentage. The combined rate is 12 / 200 = 6%.',
      check: "The individual rates are 10% and 5%. Their simple average of 7.5% weights the stores equally despite their different sales volumes. Set both sales values to zero to verify the blank result.",
    },
  ],
  faq: [
    { question: "Is GPT-5.4 Mini enough for coding?", answer: "Try it for a small change with a reproducible failing test. If the result depends on several shared utilities, supply the callers as well. Consider GPT-5.4 when a fix that passes the local test breaks another part of the program." },
    { question: "Can Mini summarize a long PDF?", answer: "It can work well on a section with a narrow question. Check that the text you need was extracted and request page or section references. If the conclusion depends on exceptions in distant sections, test the full model with those passages included." },
    { question: "Why is the message limit smaller than an API context window?", answer: "The GPTiTi message field counts characters in a single entry. An API context window is measured in tokens and also covers other conversation material. The two figures measure different things." },
  ],
};

export default mini54;
