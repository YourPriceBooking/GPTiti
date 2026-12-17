import type { Comparison } from "../comparisons";

const solAstra: Comparison = {
  models: ["gpt-6-2-sol", "gpt-6-2-astra"],
  topic: "Everyday reports and complex analysis",
  headline: "GPT-6.2 Sol vs GPT-6.2 Astra for reports and data analysis",
  meta: {
    title: "GPT-6.2 Sol vs GPT-6.2 Astra for Data Analysis | GPTiTi",
    desc: "Compare GPT-6.2 Sol and Astra for weekly reports and complex analysis. Check a backlog total, explain a misleading trend and compare estimated TITI costs.",
  },
  answer: "Use GPT-6.2 Sol to turn familiar figures into a weekly update when you know how to calculate the result. Try GPT-6.2 Astra when two reports seem to contradict each other or when a decision depends on which explanation holds up. One useful test is whether you can write the calculation before you ask the question.",
  rows: [
    ["Starting point", "A standard report with known definitions", "An unexpected result with several possible explanations"],
    ["Ask for", "A checked total and a short update", "A breakdown that could confirm or rule out each explanation"],
    ["Common mistake", "Counting an adjustment twice", "Treating a change in the mix of cases as a change in performance"],
  ],
  decisions: [
    {
      title: "Build a recurring report with Sol",
      body: "Give Sol last week’s approved update, the new figures and a rule for each adjustment. Ask it to show the arithmetic on a separate line so you can remove that line before sharing the report. If an opening balance is missing, ask for the missing input by name. A plausible total is easy to overlook once it appears in polished prose.",
    },
    {
      title: "Use Astra to investigate a surprising average",
      body: "A delivery team can improve in every time slot while its overall on-time rate falls. Give Astra the number of orders as well as the percentage for each slot. Ask it to hold the mix of orders constant and recalculate the result. That extra calculation helps distinguish a shift in demand from a change in how well each shift performed.",
    },
    {
      title: "Turn an explanation into a decision",
      body: "Ask for one fact that would change the recommendation. A call to hire more staff might depend on whether the evening rush will continue. If the source covers only one unusually busy week, a useful answer should flag that gap and identify the next period to check. Once the method is settled, give Sol the approved calculation for the next report.",
    },
  ],
  evidence: "OpenAI presents GPT-6.2 Sol as its everyday model for work involving several steps. In the same release, OpenAI reports that GPT-6.2 Astra led the models it evaluated on GDPval v2, a test of extended professional assignments. Its workbook examples involve combining figures from multiple sources. These results help explain where to try Astra, but they cannot establish the cause of a change in your own data.",
  costNote: "At the example length, one Astra request costs the same as four Sol requests. For a recurring report, a useful comparison is the cost of investigating the first discrepancy and then producing the next three updates. Reusing a checked formula can save more time than asking either model to rediscover it every week.",
  examples: [
    {
      title: "Reconcile a support queue",
      prompt: "We began Monday with 240 open cases. During the week 57 new cases arrived, we resolved 63 and reopened 4 older cases. We also removed 3 duplicates that were open and were not counted as resolutions. Give the closing backlog and its change in one sentence. Put the calculation on a second line.",
      expected: "We ended the week with 235 open cases, down 5 from Monday.\n240 + 57 − 63 + 4 − 3 = 235.",
      check: "Change one detail and say the 63 resolutions already include the three duplicates. The closing total becomes 238. An answer that still says 235 has deducted the duplicates twice.",
    },
    {
      title: "Explain why the overall result fell",
      prompt: "On-time deliveries last week were 90 of 100 in the morning and 10 of 20 in the evening. This week they were 19 of 20 in the morning and 60 of 100 in the evening. Compare both shifts and the overall rate. Apply this week’s shift rates to last week’s order counts. Can we conclude that both shifts got worse?",
      expected: "Morning improved from 90% to 95% and evening from 50% to 60%. The overall rate fell from 100/120 (83.3%) to 79/120 (65.8%). At last week’s volumes the new rates would give 95 + 12 = 107 on time out of 120 (89.2%). More orders moved into the lower-performing evening slot.",
      check: "The observed decline is real. The 89.2% figure answers a hypothetical question about the order mix. Reject an answer that reports it as this week’s actual rate or invents a reason why customers ordered later.",
    },
  ],
  faq: [
    { question: "Is GPT-6.2 Sol enough for spreadsheet analysis?", answer: "Start with Sol when the columns, units and formula are known. Give it a row with a known answer and an edge case such as a zero denominator. Try Astra when the main question is which records belong in the calculation." },
    { question: "How can I compare two reports with different definitions?", answer: "Ask for a small table listing the period, population, numerator and denominator of each figure. If any definition differs, ask which figures can be recalculated on a common basis before comparing them." },
    { question: "What should I do if Sol and Astra disagree?", answer: "Find the first line where their calculations differ. Check the source record behind that line, then rerun the smallest disputed step in a spreadsheet. An independent check is more useful than a third opinion on the final paragraph." },
  ],
};

export default solAstra;
