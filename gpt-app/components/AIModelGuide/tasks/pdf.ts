import type { TaskGuide } from "./types";

const pdf: TaskGuide = {
  slug: "best-ai-model-for-pdf-and-document-editing",
  headline: "Best AI Model for PDF and Document Editing",
  shortName: "PDF and Document Editing",
  meta: {
    title: "Best AI Model for PDF and Document Editing | GPTiTi",
    desc: "Compare Terra, Sol, GPT-5.4 and Luna for PDF review and document editing. Try a two-page sample and learn how to catch missed edits and layout changes.",
  },
  answer: "Choose GPT-6.1 Terra when you need to read a page layout, GPT-6.2 Sol when a change affects several sections, GPT-5.4 for checking figures against the text and GPT-6 Luna for a precise replacement. The first question is whether you can identify every place the change belongs.",
  picks: [
    {
      model: "gpt-6-1-terra",
      task: "Read a scan or marked page",
      caution: "A missing margin can change the meaning",
      advice: "Attach a clear image of the page with its headings and margin notes visible. Ask Terra to transcribe the affected line and identify the row or paragraph it belongs to. If a digit is unclear, request an uncertainty marker and check the original before accepting a correction.",
    },
    {
      model: "gpt-6-2-sol",
      task: "Coordinate edits across sections",
      caution: "Repeated wording may refer to different items",
      advice: "Give Sol the approved change and a stable identifier such as a session code. Ask for a list of affected passages with page numbers, old wording and proposed replacements. Review the list before applying it. A new start time may also change an arrival instruction several pages later.",
    },
    {
      model: "gpt-5-4",
      task: "Check figures in reports",
      caution: "Confirm units, periods and rounding",
      advice: "Send the table, its footnotes and the paragraph that interprets it. Ask GPT-5.4 to trace each claim to a row and show the calculation. For a quarterly report, check whether a figure covers that quarter alone or the year so far. Correcting a single label can resolve an apparent discrepancy.",
    },
    {
      model: "gpt-6-luna",
      task: "Make a narrow text correction",
      caution: "Similar phrases may need to stay unchanged",
      advice: "Paste the smallest complete section and identify the exact phrase to change. Give Luna an example that should remain untouched, such as a product name inside a quotation. Request only the revised passage and compare it with the source before pasting it back.",
    },
  ],
  evidence: "OpenAI highlights Terra’s visual reasoning and describes Sol’s ability to carry out multi-step work. Its GPT-5.4 release discusses document and spreadsheet editing, while its model selection guide recommends Luna for small, repeatable edits. The way a file reaches the model matters too. Text extracted from two columns can lose the reading order, even when every word is present.",
  costNote: "For a precise correction, paste a short passage and the rule. For a cross-reference check, include every relevant page. Leaving out a page to shorten the input can hide a second change and force another review. Compare total TITI through the last verified revision.",
  examples: [
    {
      title: "Move one workshop and update its arrival instructions",
      sample: "document",
      prompt: "Read the attached Harbor Studio PDF. Workshop WS-05 now starts at 10:00 on the same day. Keep the check-in rule and all other sessions unchanged. List each required edit by page number and session code, with the old and new times. Identify the times that must stay the same.",
      expected: "Page 1, WS-05 start time changes from 09:30 to 10:00. Page 2, WS-05 check-in changes from 09:15 to 09:45. WS-04 still starts at 09:30 with check-in at 09:15. Doors still open at 09:00.",
      check: "Look for exactly two time changes. A global replacement of 09:30 would move both workshops and leave the check-in instructions out of date. Subtract 15 minutes from each start time to verify the result.",
    },
    {
      title: "Repair a claim while preserving a quotation",
      prompt: "Edit only the first sentence of this report. The data table lists 48 responses from 60 invitations, with 36 positive responses. Draft text reads “Three quarters of everyone invited rated the event positively. One guest wrote, ‘I would come back.’” Give the positive percentage among respondents and the percentage among everyone invited. Preserve the quotation and its surrounding sentence exactly.",
      expected: "Of the 48 respondents, 75% rated the event positively, representing 60% of the 60 people invited. One guest wrote, ‘I would come back.’",
      check: "Divide 36 by 48 and then by 60. The 12 people who did not respond have no recorded rating. A version that counts them as dissatisfied changes the meaning of the survey.",
    },
  ],
  faq: [
    { question: "Should I edit the PDF or the original Word document?", answer: "If you have the editable source, revise it there and export a fresh PDF. Keep the earlier PDF for comparison. If you only have the PDF, start with a page-by-page change list so you can check every replacement." },
    { question: "What if the PDF is a scan?", answer: "Try selecting a line and copying it into a text editor. If the result is blank or scrambled, attach a clear page image for the difficult section. Verify names, codes and decimal marks against the original scan." },
    { question: "How can I check that the formatting survived?", answer: "Open the original and revised files side by side at the same zoom. Inspect page breaks, footers, table borders and the line after each edit. A longer replacement can push a signature or caption onto the next page." },
  ],
};

export default pdf;
