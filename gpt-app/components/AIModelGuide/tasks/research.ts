import type { TaskGuide } from "./types";

const research: TaskGuide = {
  slug: "best-ai-model-for-research",
  headline: "Best AI Model for Research",
  shortName: "Research",
  meta: {
    title: "Best AI Model for Research and Source Checking | GPTiTi",
    desc: "Compare four GPT models for literature reviews, source checks and data analysis. Trace a corrected claim and test whether missing data changes a conclusion.",
  },
  answer: "Choose GPT-6.3 Astra to test an assumption with data. Try GPT-6.2 Astra for a literature review, GPT-6 Astra to challenge an explanation and GPT-6.2 Sol to organize sources before reading the full papers.",
  picks: [
    {
      model: "gpt-6-3-astra",
      task: "Test a hypothesis with data",
      caution: "A correct calculation can use the wrong population",
      advice: "Supply a data sample, the unit of observation and the exclusion rules. Ask for a reproducible calculation, then change one assumption. In a survey, try assigning every missing answer to the same option. Test any code against a case you can calculate by hand.",
    },
    {
      model: "gpt-6-2-astra",
      task: "Compare papers in a literature review",
      caution: "Similar labels can hide different methods",
      advice: "Define a row for each study with columns for population, method, outcome, follow-up period and source location. Ask Astra to put “unreported” in gaps. Two papers can both describe retention while measuring different things, such as opening an app once or using it every week. Resolve that difference before combining their figures.",
    },
    {
      model: "gpt-6-astra",
      task: "Challenge an explanation",
      caution: "Plausible alternatives still need evidence",
      advice: "Ask for a competing explanation and one prediction that would distinguish it from yours. If a library reports more visits after extending its hours, check whether a new entrance counter changed the measurement. Compare its figures with independent manual counts.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Screen abstracts and organize references",
      caution: "An abstract rarely contains every eligibility detail",
      advice: "Give Sol a short inclusion rule and numbered abstracts. Ask for a reason and an exact supporting phrase for each decision. Keep an “unclear” group for papers that need the full text. Review excluded papers first, since a missed source can disappear from every later stage of the review.",
    },
  ],
  evidence: "OpenAI recommends GPT-6.3 Astra for checking research hypotheses with code. Its GPT-6.2 release reports that 6.2 Astra scored nine percentage points above GPT-6 Astra on Terminal-Bench-Science 0.1, an evaluation of scientific work in a terminal. Citation accuracy and literature coverage require separate checks. The model references describe capabilities that also depend on the tools available in a given chat.",
  costNote: "Screen abstracts with Sol, then pass relevant excerpts to Astra with source IDs and page numbers. The 6.2 and 6.3 Astra estimates match, but resending whole papers can change the total. Compare actual TITI per verified claim using identical excerpts.",
  examples: [
    {
      title: "Trace three headlines back to one dataset",
      prompt: "Use only these fictional records. [A] The city’s 2 April bulletin says 48 km of cycle routes opened in March. [B] A newspaper on 3 April repeats 48 km and cites A. [C] A travel blog on 5 April cites B. [D] The city’s 8 April correction says 6 km of the original 48 were planned for May and the rest opened in March. Write one sentence with the corrected March figure and record IDs. How many independent reports originally supplied the 48 km figure?",
      expected: "The city corrected its March total to 42 km after excluding 6 km scheduled for May [A, D]. The original figure came from one city report. B and C add no independent measurements, and D supersedes the original claim.",
      check: "Trace C to B and B to A. All three share the same origin. The correction gives a planned opening month for the remaining section. Whether it actually opened in May is unknown.",
    },
    {
      title: "Check whether missing responses can reverse a result",
      prompt: "Two libraries each surveyed 100 registered users. At East, 72 of 80 respondents preferred longer hours. At West, 76 of 95 respondents did. Compare support among respondents, then calculate the lowest and highest possible support among all 100 invited users at each branch. Can we say East had higher support among all invitees?",
      expected: "Among respondents, East had 90% support and West had 80%. East has 20 unknown answers, so its full group could range from 72% to 92%. West has 5 unknown answers, giving 76% to 81%. The order could reverse. If everyone missing opposed the change, West would lead 76% to 72%.",
      check: "Assign all missing East answers to support and all missing West answers to opposition. East would lead 92% to 76%. These scenarios describe possible extremes. The missing opinions remain unknown.",
    },
  ],
  faq: [
    { question: "Can I rely on an AI-generated bibliography?", answer: "Open each original publication. Check its title, authors, year and DOI or publisher URL. Then locate the passage supporting your sentence. A real paper can still be cited for something it never says." },
    { question: "How do I research a recent development?", answer: "Check the publication date, the period the source covers and any later corrections. Confirm which pages the chat actually accessed. If a page is unavailable, supply the dated excerpt yourself and record what remains unverified." },
    { question: "What if two credible sources disagree?", answer: "Compare their definitions, time periods and sample selection. Look for an updated version or a shared dataset. If the disagreement remains, report both estimates with their scope and explain what evidence would resolve it." },
  ],
};

export default research;
