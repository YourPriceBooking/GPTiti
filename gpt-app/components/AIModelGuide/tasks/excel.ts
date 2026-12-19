import type { TaskGuide } from "./types";

const excel: TaskGuide = {
  slug: "best-ai-model-for-excel-and-spreadsheets",
  headline: "Best AI Model for Excel and Spreadsheets",
  shortName: "Excel and Spreadsheets",
  meta: {
    title: "Best AI Model for Excel and Spreadsheets | GPTiTi",
    desc: "Compare four GPT models for Excel formulas, workbook audits and charts. Download a sample XLSX, check two formula problems and compare costs in TITI.",
  },
  answer: "Start with GPT-5.4 for an Excel formula you can check on a few rows. Try GPT-6.2 Astra when several sheets feed one report, or GPT-6.3 Astra when an import script keeps producing the wrong totals. If you only have a screenshot, GPT-6.1 Terra can help you identify which labels and values to investigate.",
  picks: [
    {
      model: "gpt-6-3-astra",
      task: "Debug a recurring import",
      caution: "A correct total can hide duplicate rows",
      advice: "Share the import code, sample rows and expected output. Ask Astra where the row count first changes. A product lookup with two matching prices can turn one order into two. Test the fix with both a duplicate key and a missing price.",
    },
    {
      model: "gpt-6-2-astra",
      task: "Reconcile a multi-sheet workbook",
      caution: "Check date ranges and units across tabs",
      advice: "Share the summary formula and its source ranges. Ask Astra to list the units and exclusions for each sheet. If one tab records boxes and another records individual items, ask where the conversion factor enters the calculation.",
    },
    {
      model: "gpt-5-4",
      task: "Write and repair Excel formulas",
      caution: "Test the last cell after copying",
      advice: "Name your Excel version, the target cell and the direction you will copy the formula. Include a normal row and an exception such as a fully returned order. Ask GPT-5.4 to predict both results. Check the formula bar in the last row to catch a reference that stayed fixed when it should have moved.",
    },
    {
      model: "gpt-6-1-terra",
      task: "Interpret a chart or screenshot",
      caution: "A screenshot can hide filters and formulas",
      advice: "Include the axes, legend and nearby units. Ask Terra to identify the series behind each number and flag any label it cannot read. If a bar looks too short, inspect the chart’s source range and any active filters in Excel before changing the underlying figures.",
    },
  ],
  evidence: "In its GPT-5.4 release, OpenAI reports a mean score of 87.3% on an internal set of spreadsheet modeling tasks. Its GPT-6.2 release describes workbooks that combine multiple sources and follow an existing template. The recommendations for GPT-6.3 Astra and Terra draw on their documented coding and visual reasoning strengths. The workbook below is a GPTiTi exercise you can use to compare all four models on the same task.",
  costNote: "A pasted formula and a few rows often reveal a reference error. For a multi-sheet total, include the formulas it depends on. Both Astra versions have the same catalog estimate, but longer inputs and follow-up checks can change the final cost.",
  examples: [
    {
      title: "Calculate net sales after returns",
      sample: "workbook",
      prompt: "Use the Orders sheet in the attached workbook. Count only Shipped orders. Net sales equal units kept times unit price. Give the English Excel formula for F2 to fill down through F6, the total formula for F7 and the six expected results in order. Keep columns A through E unchanged.",
      expected: "P-101 contributes 6 × 15 = 90. P-104 contributes 3 × 25 = 75. The cancelled, fully returned and pending orders contribute zero. F2 through F7 should read 90, 0, 0, 75, 0 and 165.",
      code: 'F2  =IF(B2="Shipped",(C2-D2)*E2,0)\nF7  =SUM(F2:F6)',
      check: "In a copy, change P-105 from Pending to Shipped. Its six units at 10 each bring the total to 225. A fixed value of 165 would have passed the first check.",
    },
    {
      title: "Fix a formula that breaks when copied sideways",
      prompt: "A2 and A3 contain 80 and 150. B1, C1 and D1 contain 5%, 10% and 20%. I want each amount multiplied by each rate. My formula =A2*B1 gives 4 in B2, but copying it right gives 0.4 in C2. Explain why. Give a single formula for B2 that fills across and down, all six results and the resulting formula in D3.",
      expected: "The original formula becomes =B2*C1 in C2, so it multiplies 4 by 10%. Use =$A2*B$1 in B2. That keeps the amounts in column A and the rates in row 1. The first row gives 4, 8 and 16. The second gives 7.5, 15 and 30. D3 contains =$A3*D$1.",
      check: "Change C1 to 12%. Only C2 and C3 should change, to 9.6 and 18. If the whole grid changes, inspect which references the dollar signs fixed.",
    },
  ],
  faq: [
    { question: "What should I send when Excel shows an error?", answer: "Copy the formula from the formula bar, the exact error and a few input values. Include the cell address and the result you expected. For a lookup, include one matching record and one missing key." },
    { question: "Why does Excel reject a formula that looks correct?", answer: "Check the function names and argument separator used by a working formula in your installation. Tell the model your Excel version and locale. A function available in a newer version may need a different approach in an older workbook." },
    { question: "How do I check an AI-edited XLSX file?", answer: "Open a copy in Excel and recalculate it. Compare sheet names, row counts and control totals with the original. Change one input and confirm the dependent cells update while unrelated cells stay unchanged." },
  ],
  extraSources: [
    { label: "Microsoft Excel reference types", url: "https://support.microsoft.com/en-us/excel/switch-between-relative-and-absolute-references" },
  ],
};

export default excel;
