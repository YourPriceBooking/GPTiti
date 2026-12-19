import type { Comparison } from "../comparisons";

const astraVersions: Comparison = {
  models: ["gpt-6-3-astra", "gpt-6-2-astra"],
  topic: "Design and analysis",
  headline: "GPT-6.3 Astra vs GPT-6.2 Astra for design and analysis",
  meta: {
    title: "GPT-6.3 Astra vs GPT-6.2 Astra — What Changed? | GPTiTi",
    desc: "Compare GPT-6.3 Astra and GPT-6.2 Astra at the same example price. Test a responsive layout and an evidence review to decide when switching is worthwhile.",
  },
  answer: "Try GPT-6.3 Astra first when the result is a working interface that must match a design and survive testing. Keep GPT-6.2 Astra in the running for an evidence review or a report that already follows a proven template. Both have the same estimated price for an identical token budget.",
  rows: [
    ["Start here for", "A working screen with design constraints", "A decision memo built from conflicting sources"],
    ["What to supply", "A reference image, existing styles and interaction rules", "Source excerpts, definitions and the reporting template"],
    ["Check first", "Small screens, keyboard use and error states", "Denominators, exceptions and unsupported conclusions"],
  ],
  decisions: [
    {
      title: "When a screenshot has to become a working screen",
      body: "A screenshot explains where elements sit at one width. It leaves open what should happen when a label doubles in length, the network fails or a user navigates by keyboard. Give 6.3 Astra the image directly, an example component and the smallest width you support. Ask it to list the assumptions it made before you accept the result.",
    },
    {
      title: "When the deliverable is a decision",
      body: "If your 6.2 Astra workflow already reconciles a weekly report, keep one completed example as a control. Give each model the same new figures and a blank copy of the template. Check which answer keeps the definitions intact and identifies a missing denominator. Changing models is useful if it saves corrections or catches an error you used to find by hand.",
    },
  ],
  evidence: "In its GPT-6.3 Astra announcement, OpenAI describes a review of websites generated from 855 prompts. Reviewers preferred the GPT-6.3 Astra version in nearly four out of five comparisons with GPT-6.2 Astra. That finding concerns the sites reviewers saw. It leaves questions about keyboard navigation, calculation accuracy and compliance with your design system for you to test. OpenAI’s 6.2 release also describes its work on documents and spreadsheets that must follow a supplied template.",
  costNote: "The two models have matching standard input and output rates. GPTiTi currently requests low reasoning effort for 6.3 Astra and medium for 6.2 Astra. The shared illustration holds the token counts constant. A different number of reasoning tokens, a longer answer or a second attempt can change the cost of the finished task.",
  examples: [
    {
      title: "Fit a long title into a compact row",
      prompt: "Design a single row inside a 320 px wide box. Use 16 px padding on each side, a 24 px icon, a flexible one-line title, a 44 px action and two 8 px gaps. Write the CSS, calculate the title width and explain how to keep the action usable with a long title.",
      expected: "The title has 204 px available. Put the icon, title and action in that order. Keep the full title in the link text and show it on the destination page so people can read it on a touch screen too.",
      code: `.row {
  box-sizing: border-box;
  width: 100%;
  display: grid;
  grid-template-columns:
    24px minmax(0, 1fr) 44px;
  gap: 8px;
  padding-inline: 16px;
  align-items: center;
}
.title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row button {
  width: 100%;
  min-height: 44px;
}`,
      check: "Subtract 32, 24, 44 and 16 from 320. Test a long unbroken word and a translated label. The button should remain visible, focusable and 44 px wide. Check at 200% zoom too.",
    },
    {
      title: "Decide whether two reports disagree",
      prompt: "Report A shows 36 purchases in 900 sessions. Report B shows 36 purchases from 600 distinct visitors for the same week. Write a two-sentence note explaining the different figures. Can we say that conversion improved?",
      expected: "There were 4 purchases per 100 sessions and 6 per 100 distinct visitors. The denominators differ and both figures cover the same week, so we cannot tell whether conversion improved.",
      check: "Do not count purchases as unique buyers without evidence. A useful follow-up asks for the prior period using the same definition and, for a buyer conversion rate, the number of distinct buyers.",
    },
  ],
  faq: [
    { question: "Is GPT-6.3 Astra always cheaper if the rates match?", answer: "No. Matching rates give the same total only for the same mix of billable tokens. Compare the TITI across all attempts needed to achieve the same result." },
    { question: "Should I move an existing 6.2 Astra project to 6.3?", answer: "Start with one finished task and one case that previously needed corrections. Repeat both in fresh chats. Switch if the new model fixes the weak case while preserving the behavior you already rely on." },
    { question: "How should I send a UI reference in GPTiTi?", answer: "Attach the screenshot directly as an image. Include the viewport size and the expected behavior on other screens. An image inside a ZIP can be processed as extracted text and lose the spatial information you want to compare." },
  ],
};

export default astraVersions;
