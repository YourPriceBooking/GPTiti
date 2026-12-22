import type { Comparison } from "../comparisons";

const solVersions: Comparison = {
  models: ["gpt-6-1-sol", "gpt-6-2-sol"],
  topic: "Writing, editing and project planning",
  headline: "GPT-6.1 Sol vs GPT-6.2 Sol for writing and project planning",
  meta: {
    title: "GPT-6.1 Sol vs GPT-6.2 Sol for Writing and Plans | GPTiTi",
    desc: "Should you switch from GPT-6.1 Sol to GPT-6.2 Sol? Test a customer email and a project schedule, compare revisions and see how the same TITI estimate can vary.",
  },
  answer: "Start with GPT-6.2 Sol for a new project where one revision can change the plan, the deadline and the message you send. Keep GPT-6.1 Sol in the comparison if it already turns your technical notes into accurate copy in a familiar voice. Both have the same example cost in GPTiTi. The useful difference is how much work remains after the first draft.",
  rows: [
    ["Where to start", "An established brief and an approved writing sample", "A new brief with tasks that depend on each other"],
    ["Good test", "Rewrite a technical note for a customer", "Update a schedule and the customer promise together"],
    ["Review closely", "Qualifiers, eligibility and the requested action", "Dates that appear in more than one place"],
  ],
  decisions: [
    {
      title: "Compare the facts before judging the writing",
      body: "A smoother email can quietly turn an optional feature into a promise. Give each model the same source paragraph, audience and word limit. Underline who qualifies, what has changed and what the reader should do. Set aside any version that drops a condition. Then read the remaining drafts aloud and compare them with a message you would send.",
    },
    {
      title: "Give 6.1 Sol a useful baseline",
      body: "If you already have a weekly newsletter, supply one accepted issue and one sentence you rejected, with a reason. Ask for a revision of a single section. Check whether the model borrowed facts from the old issue along with its tone. Save the approved wording so you can judge a future switch on the same material.",
    },
    {
      title: "Test 6.2 Sol when a deadline moves",
      body: "Describe the order of work, who is available and which tasks can run together. After the first schedule, move one dependency. Ask for the revised plan, a list of dates that changed and a short note to the client. A strong answer updates every affected item and leaves independent work alone.",
    },
  ],
  evidence: "OpenAI evaluated GPT-6.1 Sol on complex PDF questions and business workflows. In the GPT-6.2 release, OpenAI reports a 5.3 percentage point gain for 6.2 Sol over 6.1 Sol on its internal GDPval v2 evaluation of extended professional tasks. That comparison supports testing the newer model on multi-step work. It says little about which draft will sound like your editor.",
  costNote: "Both Sol versions have the same estimated cost at each shared level. A long brief, a detailed schedule and a second revision can change the actual charge even when the starting rates match. Compare the combined TITI for the first draft and all corrections, then count the edits you still had to make by hand.",
  examples: [
    {
      title: "Make a policy change easy to act on",
      prompt: "Write a friendly email body of at most 40 words to an existing annual member. From 1 May, annual members can pause once per year for up to 30 days. Monthly plans are unchanged. A pause starts only after support confirms it. Tell the reader how to request one by replying. Leave out the subject and greeting.",
      expected: "From 1 May, you can pause your annual membership once a year for up to 30 days. Reply to this email to request a pause. It starts when our support team confirms it.",
      check: "A draft that says “Reply to start your pause” changes the policy. Check that the limit applies once a year and that a member can choose fewer than 30 days. The monthly plan detail can be omitted for this audience.",
    },
    {
      title: "Replan a launch after a missed cutoff",
      prompt: "A print job starts at 09:00 on Tuesday. Layout takes two hours. Proofreading and image checks both start after layout, run in parallel and take 90 and 30 minutes respectively. Approval takes 30 minutes after both checks finish. The printer accepts approved files up to and including 13:00 each weekday for dispatch that day. Files arriving later go out the next weekday. Calculate the earliest dispatch. Then delay the start by 15 minutes and write one sentence to the client with the new dispatch day.",
      expected: "Layout ends at 11:00. Proofreading finishes at 12:30 and image checks at 11:30. Approval finishes at 13:00, in time for Tuesday dispatch. A 15-minute delay moves approval to 13:15.\nYour print order will go out on Wednesday because we missed Tuesday’s cutoff.",
      check: "Adding the parallel checks together wrongly delays the original order. Now shorten only the image check by 15 minutes. Dispatch should still be Wednesday in the delayed case because proofreading finishes later.",
    },
  ],
  faq: [
    { question: "Is GPT-6.2 Sol better for creative writing?", answer: "The professional task scores do not settle a style preference. Give both versions a paragraph in your voice and ask for a short continuation. Hide the model names and mark the sentences you would keep. Compare the factual edits separately." },
    { question: "Does GPT-6.1 Sol still make sense at the same example price?", answer: "Yes, if it consistently produces copy your reviewers accept. Try 6.2 Sol on the cases that usually need another round, such as a change in audience or a late correction that affects several sections." },
    { question: "How do I compare the models over several messages?", answer: "Start a fresh chat with each version. Use the same opening brief and send an identical correction as a follow-up. Check the revised dates in the plan, the summary and the client message before comparing the total cost." },
  ],
};

export default solVersions;
