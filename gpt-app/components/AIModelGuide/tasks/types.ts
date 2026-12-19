export type TaskGuide = {
  slug: string;
  headline: string;
  shortName: string;
  meta: { title: string; desc: string };
  answer: string;
  picks: {
    model: string; // Guide slug, for example gpt-6-3-astra
    task: string; // Short table entry
    caution: string; // Short table entry
    advice: string; // Practical paragraph for this model
  }[];
  evidence: string;
  costNote: string;
  examples: {
    title: string;
    prompt: string;
    expected: string;
    check: string;
    code?: string;
    sample?: "tickets" | "workbook" | "document";
  }[];
  faq: { question: string; answer: string }[];
  extraSources?: ({ label: string; url: string } | { citation: string })[];
};
