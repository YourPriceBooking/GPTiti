import type { TaskGuide } from "./types";

const writing: TaskGuide = {
  slug: "best-ai-model-for-writing-and-seo",
  headline: "Best AI Model for Writing and SEO",
  shortName: "Writing and SEO",
  meta: {
    title: "Best AI Model for Writing and SEO Content | GPTiTi",
    desc: "Compare GPT-6.1 Sol, GPT-6.2 Sol and GPT-6.3 Astra for article writing, editing and SEO. Test a title, a meta description and an evidence-based rewrite.",
  },
  answer: "Try GPT-6.2 Sol first for an article that needs a clear structure, a useful opening and consistent revisions. Choose GPT-6.1 Sol to turn a detailed source into copy that fits an established voice. Use GPT-6.3 Astra for an editorial review when several sources disagree or two pages on your site seem to answer the same question.",
  picks: [
    {
      model: "gpt-6-1-sol",
      task: "Edit source material into publishable copy",
      caution: "Keep exceptions and attribution intact",
      advice: "Give 6.1 Sol a source passage and a short writing sample for tone. Ask for a draft followed by each factual claim and its supporting line. Check qualifiers such as “on weekdays” and “in our test”. Those words often determine what you can promise a reader.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Plan, draft and revise an article",
      caution: "Check for repeated advice under different headings",
      advice: "Ask 6.2 Sol for an outline where each heading answers a different part of the reader’s question. Supply photographs, measurements or interview notes for each section. Draft the title and description last, then check that the opening delivers what the title promises.",
    },
    {
      model: "gpt-6-3-astra",
      task: "Audit claims and overlapping pages",
      caution: "Similar keywords can reflect different reader needs",
      advice: "Give Astra two related pages. Ask which question each answers, which examples are unique and where the advice conflicts. Choosing a bike rack and installing one involve similar vocabulary but different decisions. Check actual search queries before combining the pages.",
    },
  ],
  evidence: "OpenAI highlights document comprehension for GPT-6.1 Sol, writing and multi-step work for GPT-6.2 Sol, and research and verification for GPT-6.3 Astra. Google Search Central emphasizes original value for readers and recommends checking AI-assisted material, including metadata, for accuracy and relevance. No model can guarantee a search position.",
  costNote: "Both Sol versions have the same example price. To compare the cost of a complete article, include the outline, draft, revisions and factual review. For a focused Astra review, send the disputed paragraph with the supporting passages. Keep the surrounding context when it affects the meaning of a claim.",
  examples: [
    {
      title: "Match the title and description to a specific search",
      prompt: "A reader asks “Can I take my bike on the Harbor Ferry?” Our guide says regular bicycles are welcome on weekday sailings after 09:30. There are six bike spaces per sailing, assigned in arrival order. The guide has no weekend information. Write a page title, a meta description and a one-sentence opening. Put each on its own line without labels. Use only these facts.",
      expected: "Taking a Bike on the Harbor Ferry on Weekdays\nSee when you can bring a regular bicycle aboard the Harbor Ferry on weekdays and how the six bike spaces on each sailing are assigned.\nYou can bring a regular bicycle on weekday sailings after 09:30 if one of the six first-come, first-served spaces is available.",
      check: "The title tells weekend travelers that the page has a narrower scope. The opening gives a usable answer immediately. Reject any version that guarantees a space, promises free carriage or claims that bikes are banned at weekends.",
    },
    {
      title: "Replace an unsupported product claim with a useful observation",
      prompt: "Edit this line for a sketchbook review. “The paper is perfect for every marker and never bleeds.” Our only evidence is a test on one page with a black water-based marker. One pass left the back clean. After three passes, a small spot appeared on the back. We did not test alcohol-based markers. Write two sentences in the first person plural. Keep the evidence and identify the untested case.",
      expected: "On the page we tested, one pass with a black water-based marker left the back clean, but three passes left a small spot on the reverse. We haven’t tested alcohol-based markers.",
      check: "A reader should be able to tell which pen was used, what happened with repeated strokes and which question remains open. First-person language is appropriate here because the brief supplies the publication’s own test notes.",
    },
  ],
  faq: [
    {
      question: "Can an AI model tell me which keywords bring traffic?",
      answer: "For an existing page, give it a dated export of queries, clicks and impressions from your own search data. Ask it to group the queries by reader need and flag missing answers. Treat suggested keywords without measurements as ideas to investigate.",
    },
    {
      question: "Will Google display my AI-written title and meta description?",
      answer: "Google can draw the title link from several sources, including the title element and prominent headings. It usually builds snippets from page content and may use the meta description. Check that all three tell a consistent story.",
    },
    {
      question: "How can I tell whether an AI draft adds anything useful?",
      answer: "Highlight the details a reader could act on, such as a tested result, a worked calculation or an exception that changes a decision. If the draft only restates the question and repeats common advice, gather better source material before expanding it.",
    },
  ],
  extraSources: [
    { label: "Google Search Central guide to helpful content", url: "https://developers.google.com/search/docs/fundamentals/creating-helpful-content" },
    { label: "Google Search Central guidance on generative AI content", url: "https://developers.google.com/search/docs/fundamentals/using-gen-ai-content" },
    { label: "How Google creates title links", url: "https://developers.google.com/search/docs/appearance/title-link" },
    { label: "How Google creates search snippets", url: "https://developers.google.com/search/docs/appearance/snippet" },
  ],
};

export default writing;
