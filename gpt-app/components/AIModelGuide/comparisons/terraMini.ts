import type { Comparison } from "../comparisons";

const terraMini: Comparison = {
  models: ["gpt-6-1-terra", "gpt-5-4-mini"],
  topic: "Screenshots, tables and document edits",
  headline: "GPT-6.1 Terra vs GPT-5.4 Mini for screenshots, tables and document edits",
  meta: {
    title: "GPT-6.1 Terra vs GPT-5.4 Mini for Screenshots | GPTiTi",
    desc: "Compare GPT-6.1 Terra and GPT-5.4 Mini for screenshots and tables. Download a sample image, try a CSV edit and check both answers and TITI costs.",
  },
  answer: "Try GPT-6.1 Terra first when the layout carries meaning. A heading that spans two columns can change which number belongs in your report. Start with GPT-5.4 Mini when you can paste the rows and describe the exact edit, such as replacing a two-level header with a single line for a spreadsheet.",
  rows: [
    ["Good first task", "Read a dashboard and write its caption", "Rename columns in an export"],
    ["Useful input", "A screenshot with both header rows and the units", "The original rows and one example of the new format"],
    ["Check first", "Which heading each figure belongs to", "Column order and values after the edit"],
  ],
  decisions: [
    {
      title: "Read a table with grouped headings",
      body: "In a monthly dashboard, each month might have its own Limit and Actual columns. A model can read every digit correctly and still compare the wrong cells. Ask Terra to name the month, column and team for each figure before drawing a conclusion. If the figures came from a spreadsheet, give Mini a second version with explicit headers such as June Actual. A difference between the answers tells you where to check the original.",
    },
    {
      title: "Revise a document after a chart changes",
      body: "A report may still say that the West team had the largest backlog after a new chart replaces last month’s figure. Send Terra the updated chart, its legend and the paragraph. Ask it to quote the sentence that needs attention and write a replacement using the current values. Check whether the chart ranks teams by ticket count or by distance from their targets. Those rankings can tell different stories.",
    },
    {
      title: "Prepare a table for a spreadsheet import",
      body: "When a report becomes a CSV file, merged cells and footnotes can disappear. Give Mini the column names and tell it which units and billing periods must travel with them. Start with two rows, including one with an empty cell. Open the result in a spreadsheet and check that the blank stays in the right column before applying the edit to the rest of the table.",
    },
  ],
  evidence: "OpenAI recommends Terra for interpreting charts and screenshots. Its release describes how Terra handles technical drawings and tests visual reasoning on MMMU-Pro. OpenAI also highlights Mini’s ability to read dense interfaces. The two releases use different comparisons, so a score from either one cannot tell you which model will read your particular table more accurately.",
  costNote: "The catalog rounds Terra’s Medium estimate to the nearest hundred TITI. An attached screenshot changes the input cost. To compare the cost of editing a report, include every follow-up needed to get the headers, values and wording right. A second attempt with a clearer image can cost more than the difference between the two estimates.",
  examples: [
    {
      title: "Find the team that improved but missed its target",
      sample: "tickets",
      prompt: "Read the attached table of open tickets. Which team reduced its actual backlog from May to June but still exceeded its June limit? Write a one-sentence report caption with both actual counts, the June limit and the amount over it.",
      expected: "North cut its backlog from 17 open tickets in May to 12 in June, still 2 above its June limit of 10.",
      check: "South also reduced its backlog, but finished below its limit. West exceeded its June limit, but its backlog grew. A result of 15 for North’s limit means the answer used May’s column.",
    },
    {
      title: "Flatten a pricing table without losing the billing periods",
      prompt: "Return exactly three CSV lines. The header is Plan,Setup,Support. The rows are Basic,80,15 and Plus,120,25. A footnote says all amounts are in USD, setup is a one-time fee and support is billed monthly. Change only the two fee headers. Put the currency and billing period in parentheses, separated by a comma. Quote any field that contains a comma.",
      expected: 'Plan,"Setup (USD, one-time)","Support (USD, monthly)"\nBasic,80,15\nPlus,120,25',
      check: "Import the result using a comma as the delimiter. All three lines should have three cells. The quotes keep the commas inside the fee labels. The two plans should retain their original amounts in the same order.",
    },
  ],
  faq: [
    { question: "Can GPT-5.4 Mini read a screenshot of a table?", answer: "Yes. Both models accept images. Keep the row labels and the full stack of column headings in the screenshot. If a quick crop leaves two columns labeled Actual with no month above them, neither model has enough information to identify June reliably." },
    { question: "Should I upload a screenshot or paste spreadsheet cells?", answer: "Use a screenshot when grouping, shading or a legend explains how to read the page. Paste labeled cells for exact arithmetic. To investigate a formula, also paste the formula itself because the screenshot may show only its result." },
    { question: "How can I check whether an edited table still matches the original?", answer: "Keep a copy of the source and compare rows by a stable identifier such as a product code. Count the rows and columns, then check the cells immediately before and after each blank. A matching grand total can hide amounts that moved between rows." },
  ],
};

export default terraMini;
