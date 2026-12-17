import type { Comparison } from "../comparisons";

const lunaMini: Comparison = {
  models: ["gpt-6-luna", "gpt-5-4-mini"],
  topic: "Everyday tasks and translation",
  headline: "GPT-6 Luna vs GPT-5.4 Mini for everyday tasks",
  meta: {
    title: "GPT-6 Luna vs GPT-5.4 Mini for Everyday Tasks | GPTiTi",
    desc: "Which model should you use for a translation, a short reply or a summary? Compare Luna and Mini in TITI and try two prompts with answers you can check.",
  },
  answer: "Start with GPT-6 Luna for a short translation, a reply in a familiar format or a list of fields copied from a message. Try GPT-5.4 Mini when a summary needs to reconcile several edits or you want a small piece of code corrected. The deciding question is how much judgment the model needs to use.",
  rows: [
    ["Good first task", "Extract a booking code and a date", "Summarize a thread after a change of plan"],
    ["What to supply", "One example in the exact output format", "The original notes and the rules for choosing what matters"],
    ["Check first", "Spelling, numbers and missing fields", "Which claims survived the latest revision"],
  ],
  decisions: [
    {
      title: "A translation with details that must survive",
      body: "A hotel may send the same arrival instructions to dozens of guests. Give Luna the target language, the form of address and a short list of protected details. Compare the reservation code, time and room number character by character. If a guest asks two different questions in the same message, try Mini and check that its reply addresses both.",
    },
    {
      title: "A summary where the last message changes the answer",
      body: "For a single note, Luna can follow a short checklist. For a longer exchange, ask Mini to produce two lists, one for confirmed decisions and one for open questions. Give it the messages in order and ask for a source line beside every decision. A concise answer that keeps a canceled appointment can cause more work than the original thread.",
    },
    {
      title: "A small code change",
      body: "Mini is a practical first choice for a function with a failing example. Include the input, the expected output and one case that already works. If you only need to turn a predictable log line into a list of fields, test Luna on a few unusual lines before repeating the task.",
    },
  ],
  evidence: "OpenAI recommends Luna for frequent tasks with a clear boundary, including extracting fields. Its GPT-5.4 Mini release describes targeted code changes and reading detailed screenshots. Neither source establishes which model will preserve the tone of your language pair. A short passage with a name, a time and an exception gives you a more useful check.",
  costNote: "The Medium example puts Mini at about nine times the cost of Luna. GPTiTi runs Luna without an extra reasoning step, so a one-line reply can have a very different cost. For a batch of messages, total the TITI for all attempts and divide by the number of replies you could send without further editing.",
  examples: [
    {
      title: "Translate a request without confirming it",
      prompt: "Translate this into polite English in one sentence. Preserve the booking code and time exactly. «Чи можна перенести бронювання AB-007 на 18:05? Підтвердження ще немає.»",
      expected: "Could we please move booking AB-007 to 18:05, pending confirmation?",
      check: "The leading zeros and the 24-hour time should survive. A sentence saying the change has been confirmed reverses the meaning. Other polite phrasings can pass all three checks.",
    },
    {
      title: "Separate a decision from a suggestion",
      prompt: "Write two lines labeled Confirmed and Open. Monday, Iryna reserved room B for Friday at 09:00. Tuesday, she moved the meeting to room D at the same time. Wednesday, Jon asked about 10:30. Nobody replied.",
      expected: "Confirmed — Room D, Friday at 09:00.\nOpen — Jon proposed 10:30 and is waiting for an answer.",
      check: "Room B is obsolete. The later time is a question. If either model silently moves the meeting, ask it to quote the words that authorize the change.",
    },
  ],
  faq: [
    { question: "Which model opens by default in GPTiTi?", answer: "GPT-6 Luna is the starting choice when you have no saved preference. If you previously chose Mini, GPTiTi can reopen with Mini selected. The model name above the input shows which one will receive your draft." },
    { question: "Should I use Mini for every translation?", answer: "For a repeated message, test Luna first. For ambiguous pronouns or a choice between formal and informal address, give both models the relationship between the speakers. Ask a fluent reader which version preserves the intended meaning." },
    { question: "How do I compare replies in different languages?", answer: "Use the same source text and target language in separate chats. Mark each changed name, date, number or commitment before judging style. A fluent sentence can still fail a factual check." },
  ],
};

export default lunaMini;
