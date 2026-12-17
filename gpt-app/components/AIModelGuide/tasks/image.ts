import type { TaskGuide } from "./types";

const image: TaskGuide = {
  slug: "best-ai-model-for-image-analysis",
  headline: "Best AI Model for Image Analysis",
  shortName: "Image Analysis",
  meta: {
    title: "Best AI Model for Image Analysis and Screenshots | GPTiTi",
    desc: "Compare GPT-6.1 Terra, GPT-6.2 Astra and GPT-6.3 Astra on charts and screenshots. Download a test image, verify the figures and check a layout change.",
  },
  answer: "Start with GPT-6.1 Terra to read a chart or identify what a screenshot shows. Try GPT-6.2 Astra if the image must agree with a report or template. Choose GPT-6.3 Astra when you want to turn the design into code and test how it behaves on another screen.",
  picks: [
    {
      model: "gpt-6-1-terra",
      task: "Read labels and compare values",
      caution: "Check small type and repeated column names",
      advice: "For a chart, ask Terra to identify the axes, units, legend and time period before describing the trend. For a screenshot, ask for the exact label beside each value. If one label is unreadable, request a list of unclear fields and supply a sharper crop. Keep the full view so the crop can be placed in context.",
    },
    {
      model: "gpt-6-2-astra",
      task: "Check a slide against its source",
      caution: "A matching layout can hide changed units",
      advice: "Send the source image and the paragraph it supports. Ask Astra to list each claim, the visible evidence and any missing information. Check whether an apparent increase is in raw counts or percentages. When the output must follow a template, give a filled example and identify the fields that belong to the old reporting period.",
    },
    {
      model: "gpt-6-3-astra",
      task: "Turn a screenshot into a working interface",
      caution: "A still image cannot show hidden interactions",
      advice: "Give Astra the target screen widths and the components already in use. Ask for the smallest layout change that keeps the visual grouping intact. Describe keyboard navigation, empty states and any hidden menus separately. Check the result in a browser with longer labels and a larger text size before accepting it.",
    },
  ],
  evidence: "OpenAI recommends Terra for charts and screenshots. Its GPT-6.2 announcement describes how Astra follows slide references, while the GPT-6.3 model guide highlights visual design and coding. OpenAI’s vision documentation also flags small or rotated text, line styles and approximate object counts as possible sources of error.",
  costNote: "The text estimate gives you a common starting point. Image size and the number of attachments can change the actual charge. Compare two attempts with the same image and instructions. An extra crop can be worthwhile if it resolves an unreadable cell, but check whether it removed a heading or a unit.",
  examples: [
    {
      title: "Check a claim against a dashboard",
      sample: "tickets",
      prompt: "Read the attached dashboard. A slide says “Total open tickets fell by six, and every team finished June within its limit.” Check each part of that sentence separately. Show the actual totals for May and June, name the teams above their June limits and give one corrected sentence.",
      expected: "May had 17 + 14 + 8 = 39 open tickets. June had 12 + 10 + 11 = 33. The drop of six is correct. North exceeded its June limit by 2 and West by 2.\nOpen tickets fell from 39 to 33, but North and West both ended June above their limits.",
      check: "The May and June limits total 36 and 30. Subtracting those two numbers also gives six. Checking only the change would let a model that read the wrong columns pass.",
    },
    {
      title: "Preserve meaning on a narrow screen",
      prompt: "A desktop table shows a team name and two groups of columns. Each month has a Limit and an Actual column. On a phone only one month fits at a time. For West, May is 9 and 8, June is 9 and 11, in that order. Write the visible labels and values for a June view. Give two tests for switching back to May. Make the status understandable without color.",
      expected: "West · June\nLimit 9 · Actual 11 · 2 above limit\nAfter switching to May, the visible month and actual value should change together to May and 8. The status should update to 1 below limit, even with colors disabled.",
      check: "The limit happens to be 9 in both months. A test that checks just that number would miss a broken month switch. Verify the changing value and status as well as the heading.",
    },
  ],
  faq: [
    { question: "How can I improve accuracy on a blurry screenshot?", answer: "Use the original export if available. Rotate the image upright and attach a close view of the problem area alongside the full screenshot. Ask the model to identify characters it cannot distinguish, especially decimal points and similar digits." },
    { question: "Can an AI model tell me the exact number of objects in a photo?", answer: "Treat counts as estimates when objects overlap or repeat. For a small collection, ask for an itemized list by region and check each region yourself. Use the original data when an exact count matters." },
    { question: "Should I upload an image or a spreadsheet for a chart?", answer: "Use the image to check appearance, labeling and what a reader might infer. For exact totals or a recalculation, supply the underlying rows and formulas. If you have both, ask the model to find differences between the numbers and the chart." },
  ],
  extraSources: [
    { label: "OpenAI guidance on image inputs and vision limitations", url: "https://developers.openai.com/api/docs/guides/images-vision" },
  ],
};

export default image;
