import Link from "next/link";

import { getModelLimits } from "@/config/modelLimits.config";
import { frontendUrl } from "@/config/publicSite.json";
import type { ModelGuide } from "./modelGuides";
import { guideCostLabel } from "./guideCost";
import TryGuideModel from "./TryGuideModel";
import styles from "./ModelArticle.module.css";

const guidePath = "/ai-models-guide";
const contents = [
  ["use-cases", "Strengths and use cases"],
  ["limitations", "Limitations"],
  ["workflow", "How to use it"],
  ["request-cost", "Request cost"],
  ["examples", "Worked examples"],
  ["sources", "Sources"],
];

export default function ModelArticle({ guide, slug }: { guide: ModelGuide; slug: string }) {
  const canonical = `${frontendUrl}${guidePath}/${slug}`;
  const reference = `https://developers.openai.com/api/docs/models/${guide.modelId}`;
  const release = `https://openai.com/index/${guide.release}/`;
  const { maxTextChars } = getModelLimits(guide.modelId);
  const costLabel = guideCostLabel(guide.modelId);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        "@id": canonical + "#article",
        url: canonical,
        mainEntityOfPage: canonical,
        headline: guide.headline,
        description: guide.meta.desc,
        inLanguage: "en",
        about: { "@type": "Thing", name: guide.name, sameAs: reference },
        publisher: { "@type": "Organization", name: "GPTiti", url: frontendUrl },
        citation: [reference, release],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "AI Models Guide", item: frontendUrl + guidePath },
          { "@type": "ListItem", position: 2, name: guide.name, item: canonical },
        ],
      },
    ],
  };

  return (
    <article className={styles.article} aria-labelledby="model-heading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <header>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href={guidePath}>AI Models Guide</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{guide.name}</span>
        </nav>
        <h1 id="model-heading">{guide.headline}</h1>
        <p className={styles.lead}>{guide.lead}</p>
      </header>
      <nav className={styles.contents} aria-label="On this page">
        {contents.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>
      <section aria-labelledby="use-cases">
        <h2 id="use-cases">Where {guide.name} works well</h2>
        <p>{guide.documented}</p>
        {guide.uses.map(({ heading, body }) => (
          <div key={heading}><h3>{heading}</h3><p>{body}</p></div>
        ))}
      </section>
      <section aria-labelledby="limitations">
        <h2 id="limitations">Limitations to plan for</h2>
        {guide.limits.map(({ heading, body }) => (
          <div key={heading}><h3>{heading}</h3><p>{body}</p></div>
        ))}
      </section>
      <section aria-labelledby="workflow">
        <h2 id="workflow">How to use {guide.name} in GPTiti</h2>
        <ol className={styles.steps}>
          {guide.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        {maxTextChars !== null && (
          <p className={styles.inputNote}>
            The GPTiti message field accepts up to {maxTextChars.toLocaleString("en-US")} characters
            per message with {guide.name}.
          </p>
        )}
      </section>
      <section aria-labelledby="request-cost">
        <h2 id="request-cost">What does {guide.name} cost in GPTiti?</h2>
        <p className={styles.cost}><span>Typical request estimate</span> <strong>{costLabel}</strong></p>
        <p className={styles.inputNote}>
          {costLabel === "Demo"
            ? "A typical request estimate for this model is pending."
            : "This estimate is based on a typical 30-word message. Your prompt, attachments and the length of the reply can change the total."}
          {" "}Check the TITI usage beneath the response for the actual charge.
        </p>
      </section>
      <section aria-labelledby="examples">
        <h2 id="examples">Example prompts and how to check the answers</h2>
        {guide.examples.map(({ title, prompt, check }) => (
          <div key={title}>
            <h3>{title}</h3>
            <blockquote>{prompt}</blockquote>
            <p>{check}</p>
          </div>
        ))}
      </section>
      <section aria-labelledby="sources">
        <h2 id="sources">OpenAI sources</h2>
        <ul className={styles.links}>
          <li><a href={reference}>{guide.name} model reference</a></li>
          <li><a href={release}>{guide.releaseTitle}</a></li>
        </ul>
      </section>
      <section aria-labelledby="related">
        <h2 id="related">Compare related guides</h2>
        <ul className={styles.links}>
          {guide.related.map(({ slug, label }) => (
            <li key={slug}><Link href={`${guidePath}/${slug}`}>{label}</Link></li>
          ))}
        </ul>
        <TryGuideModel modelId={guide.modelId} name={guide.name} />
      </section>
    </article>
  );
}
