import type { TaskGuide } from "./types";

const translation: TaskGuide = {
  slug: "best-ai-model-for-translation",
  headline: "Best AI Model for Translation",
  shortName: "Translation",
  meta: {
    title: "Best AI Model for Translation and Localization | GPTiTi",
    desc: "Compare Luna, Mini, Terra and Sol for messages, app localization and document translation. Check Ukrainian and Polish examples and estimate costs in TITI.",
  },
  answer: "Start with GPT-6 Luna for repeated messages, GPT-5.4 Mini for app text with placeholders and GPT-6.1 Terra for text embedded in images. Try GPT-6.2 Sol when an earlier passage changes the meaning of a later one. To choose between close results, test a sentence where one small error would change what the reader does.",
  picks: [
    {
      model: "gpt-6-luna",
      task: "Routine messages and short notices",
      caution: "Check times, negations and exceptions",
      advice: "Give Luna the setting, the audience and one approved translation. For pickup notices, specify whether the time is a deadline or the earliest possible collection time. Read the result as a customer would. If someone following the translation could arrive too early, even a polished answer needs a correction.",
    },
    {
      model: "gpt-5-4-mini",
      task: "Buttons, notifications and translation files",
      caution: "A changed placeholder can break the interface",
      advice: "Give Mini a small group of related strings. Explain what each control does and mark keys, links and placeholders such as {userName} as protected. Compare the keys before and after, then insert a long display name and test the message on a narrow screen. A label that works in English may need a shorter local equivalent.",
    },
    {
      model: "gpt-6-1-terra",
      task: "Screenshots, diagrams and illustrated instructions",
      caution: "Confirm which label points to which object",
      advice: "Attach a clear image with the surrounding labels visible. Ask Terra to pair each original phrase with its translation and location on the page. Check the transcription first, especially where a footnote or small symbol changes the instruction. Mark unreadable text for review before laying out the translated page.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Long documents with recurring terminology",
      caution: "Check for shifts in meaning across sections",
      advice: "Give Sol a glossary with a definition and an approved translation for each recurring term. A “draft” could mean an early version of a document or a current of air. Include the relevant example sentence. When a term changes meaning, ask for the passage that justifies a different translation and record the exception for the next chapter.",
    },
  ],
  evidence: "OpenAI recommends Luna for repeatable work and Terra for interpreting visual material. Its releases highlight focused code edits for Mini and multi-step work for Sol. These are useful clues for choosing a translation workflow. The sources do not establish which model is most accurate for a particular language pair, dialect or subject.",
  costNote: "The catalog uses an English example. The same passage can take a different number of tokens in another language. Compare a representative page in the direction you actually need, include the cost of corrections and divide by the number of source words to estimate TITI per source word.",
  examples: [
    {
      title: "Translate a Ukrainian pickup notice into Polish",
      prompt: "Translate this notice into natural Polish for customers collecting equipment. Preserve the item code and time exactly. Return only the three translated sentences. «Комплект K-018 можна забрати лише після 15:00. Під час видачі достатньо показати код на телефоні. Друкувати його не потрібно.»",
      expected: "Zestaw K-018 można odebrać dopiero po 15:00. Przy odbiorze wystarczy pokazać kod na ekranie telefonu. Nie trzeba go drukować.",
      check: "“Po 15:00” means after 15:00. “Do 15:00” would turn the start time into a deadline. The final sentence should make printing optional. A prohibition on printing would also change the meaning.",
    },
    {
      title: "Test plural forms in a file manager",
      prompt: "Localize the file counts 1, 2, 5, 12, 21 and 22 into Ukrainian and Polish. Use each numeral followed by the correct form of the word for a computer file. Give one comma-separated line per language, Ukrainian first. Keep the order and omit headings.",
      expected: "1 файл, 2 файли, 5 файлів, 12 файлів, 21 файл, 22 файли\n1 plik, 2 pliki, 5 plików, 12 plików, 21 plików, 22 pliki",
      check: "Compare 21 in particular. Ukrainian uses the same form as 1 here, while Polish uses the form seen with 5. Both languages also distinguish 12 from 2. Test these values in the interface using the plural rules for each locale.",
    },
  ],
  faq: [
    {
      question: "How do I keep the explanation in a different language?",
      answer: "Specify both outputs in the prompt. Ask for the translated document in Polish and a separate note in English explaining uncertain terms. Use distinct headings so you can copy the finished translation without the notes.",
    },
    {
      question: "Should I translate a whole document in one go?",
      answer: "Keep related paragraphs and their headings together. If you split a manual, send the same glossary and the previous section’s final paragraph with each new section. Mark that paragraph as context so it appears only once in the finished text.",
    },
    {
      question: "Is translating back into the original language enough?",
      answer: "A round trip can reveal a missing condition, but it can also hide an awkward phrase that translates back cleanly. Have a fluent reader check the target text in context, especially where tone or a local expression affects what the reader understands.",
    },
  ],
  extraSources: [
    { label: "Unicode CLDR language plural rules", url: "https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html" },
  ],
};

export default translation;
