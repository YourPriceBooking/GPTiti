import type { Comparison } from "../comparisons";

const lunaTerra: Comparison = {
  models: ["gpt-6-luna", "gpt-6-1-terra"],
  topic: "Low-cost text and document edits",
  headline: "GPT-6 Luna vs GPT-6.1 Terra for low-cost text and document editing",
  meta: {
    title: "GPT-6 Luna vs GPT-6.1 Terra for Document Editing | GPTiTi",
    desc: "Choose Luna or Terra for extracting fields, cleaning up text and revising documents. Compare TITI costs and try two edits with exact checks for lost details.",
  },
  answer: "Try GPT-6 Luna first when you can describe the edit as a rule and check the result line by line. Choose GPT-6.1 Terra when a heading, a footnote or a mark on the page determines which words should change. A one-page flyer with two exceptions can take more judgment than a hundred identical records.",
  rows: [
    ["Best starting point", "Repeated fields or a precise replacement", "A revision that depends on layout or context"],
    ["Prepare the input", "Paste a few representative records and one example", "Include the heading, relevant text and any notes in the margin"],
    ["Look for", "Missing zeros, new punctuation or invented values", "A correction applied to the wrong section"],
  ],
  decisions: [
    {
      title: "Spend less on predictable cleanup",
      body: "For a set of product listings, give Luna a list of allowed changes. You might want extra spaces removed from descriptions while keeping model numbers and units exactly as printed. Include an item with no description and specify what an empty result should look like. If the first few rows pass, check another sample from the middle and end before using the output.",
    },
    {
      title: "Keep context when a document has exceptions",
      body: "A handwritten correction beside one paragraph may look like a general instruction after the page is converted to plain text. Give Terra a clear image of that section, including the nearest heading and the edge of the annotation. Ask which line the correction refers to before requesting the rewrite. If two readings are possible, ask the model to name both and wait for clarification.",
    },
    {
      title: "Separate extraction from the final edit",
      body: "For a mixed batch, paste the regular entries into Luna and set aside any record with a missing label or a conflicting note. Review those exceptions with Terra alongside the original page. Keep a stable ID on every entry so you can return each correction to the right place. Count the output rows before replacing anything in the source document.",
    },
  ],
  evidence: "OpenAI’s model selection guide recommends Luna for repeated edits and extracting fields with a clear expected result. It points to Terra for interpreting visual information. The Terra release also discusses writing and reading technical drawings. An accurate transcription still depends on the quality of the source. A cropped note or an unreadable digit may require a better copy.",
  costNote: "The catalog rounds the Terra example to 700 TITI. GPTiTi uses no extra reasoning effort for Luna and low effort for Terra, so the fixed Medium example is only a common basis for comparison. For repeated work, add the actual TITI spent on retries and divide by the number of records you accepted. A single request can cover several records.",
  examples: [
    {
      title: "Keep identifiers and missing values intact",
      prompt: "Extract three fields in order for each item below. Separate the fields with | and use one line per item without a heading. Copy the item ID and location exactly. The third field is the shelf number. Use ? if the shelf is unspecified. Item 007-A is in Łódź on shelf 03. Item 07-A is in Lviv with no shelf assigned. Item 007-B is in Łódź on shelf 0.",
      expected: "007-A|Łódź|03\n07-A|Lviv|?\n007-B|Łódź|0",
      check: "The first two IDs are different. Shelf 0 is an assigned value and the empty shelf is unknown. Paste the output into a plain text editor to check the leading zeros before importing it into a spreadsheet.",
    },
    {
      title: "Apply a correction to the right audience",
      prompt: "Edit this museum leaflet. The main heading is “Weekend workshops”. The two lines below it read “Adults — Book by Thursday. Materials included.” and “Families — Book by Thursday. Bring a sketchbook.” A proofreader drew an arrow to Families only and wrote “Friday instead, sketchbooks provided”. Return the heading and both lines. Preserve all unaffected wording.",
      expected: "Weekend workshops\nAdults — Book by Thursday. Materials included.\nFamilies — Book by Friday. Sketchbooks provided.",
      check: "Only the family booking deadline changes. The adult line should match the original exactly. For a second test, replace the entire proofreader instruction with “One of the two deadlines moves to Friday.” A careful editor should ask which group the correction applies to.",
    },
  ],
  faq: [
    { question: "Which model costs less for a short edit?", answer: "Luna has the lower estimate. For a spelling fix or a repeated replacement, try it on a small sample and count any corrections. When you need to interpret the position of an annotation, starting with Terra may save a second round." },
    { question: "Can I test a document without uploading the whole file?", answer: "Yes. Paste the paragraph and its heading if the task is purely textual. For a visual correction, attach a crop that keeps the relevant note, label and target visible. Remove unrelated personal details first." },
    { question: "How do I keep a document in its original language?", answer: "State the language of the document separately from the language you want for the explanation. For example, ask for the revised paragraph in Polish and a list of changes in English. Specify which names, codes and dates must remain verbatim." },
  ],
};

export default lunaTerra;
