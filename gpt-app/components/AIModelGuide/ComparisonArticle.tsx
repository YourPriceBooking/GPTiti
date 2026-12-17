import Link from "next/link";

import { findModelCard } from "@/config/modelDiscovery";
import { getModelLimits } from "@/config/modelLimits.config";
import { REQUEST_COST_DETAIL, requestCostLabel, requestExampleTiti } from "@/config/modelPricing.config";
import { frontendUrl } from "@/config/publicSite.json";
import { ModelGlyph } from "@/components/HomePage/RightSide/NewChatModels/ModelGlyph";
import { comparisonDate, comparisonModels, comparisonName, comparisons, comparisonSources, modelReference, type Comparison } from "./comparisons";
import { modelGuides } from "./modelGuides";
import { CopyPrompt, CostExamples, BudgetExamples } from "./ComparisonTools";
import TryGuideModel from "./TryGuideModel";
import { SampleFile, TaskAdvice, TaskTable } from "./TaskTable";
import type { TaskGuide } from "./tasks/types";
import { tasksForModels } from "./taskGuides";
import styles from "./ModelArticle.module.css";
import css from "./Comparison.module.css";

const guidePath = "/ai-models-guide";
const sections = [
  ["comparison", "At a glance"], ["decision", "How to choose"], ["cost", "Cost in TITI"],
  ["examples", "Try two prompts"], ["faq", "FAQ"], ["sources", "Sources"],
];

export default function ComparisonArticle({ article, slug }: { article: Comparison | TaskGuide; slug: string }) {
  const name = "picks" in article ? article.shortName : comparisonName(article);
  const modelKeys = comparisonModels(article);
  const canonical = `${frontendUrl}${guidePath}/${slug}`;
  const models = modelKeys.map(key => {
    const guide = modelGuides.get(key)!;
    const card = findModelCard(guide.modelId)!;
    return {
      key, guide, card,
      limit: getModelLimits(guide.modelId).maxTextChars,
      reference: modelReference(guide.modelId),
    };
  });
  const estimates = models.map(({ guide, card }) => ({
    name: guide.name, cost: requestExampleTiti(guide.modelId)!, accent: card.accent,
  }));
  const sources = comparisonSources(article);
  const related = [...comparisons].filter(([key, other]) =>
    key !== slug && ("picks" in article
      ? other.models.every(model => modelKeys.includes(model))
      : other.models.some(model => modelKeys.includes(model))),
  );
  const topics = "picks" in article ? [] : tasksForModels(...modelKeys);
  const organization = { "@type": "Organization", name: "GPTiTi", url: frontendUrl };
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article", "@id": canonical + "#article", url: canonical,
        mainEntityOfPage: canonical, headline: article.headline, description: article.meta.desc,
        image: canonical + "/preview.png", inLanguage: "en", dateModified: comparisonDate,
        author: organization, publisher: organization,
        about: models.map(({ guide, reference }) => ({ "@type": "Thing", name: guide.name, sameAs: reference })),
        citation: sources.map(source => source.url),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "AI Models Guide", item: frontendUrl + guidePath },
          { "@type": "ListItem", position: 2, name, item: canonical },
        ],
      },
    ],
  };

  return (
    <article className={styles.article} aria-labelledby="comparison-heading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <header>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href={guidePath}>AI Models Guide</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{name}</span>
        </nav>
        <h1 id="comparison-heading">{article.headline}</h1>
        <p className={css.byline}>GPTiTi · Reviewed <time dateTime={comparisonDate}>
          {new Date(comparisonDate).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}
        </time></p>
        <p className={styles.lead}>{article.answer}</p>
      </header>
      <nav className={styles.contents} aria-label="On this page">
        {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>

      <section aria-labelledby="comparison">
        <h2 id="comparison">At a glance</h2>
        {"picks" in article ? <TaskTable task={article} /> : (
          <>
            <table className={css.table} aria-label={name}>
              <thead>
                <tr>
                  <th scope="col">Comparison</th>
                  {models.map(({ key, guide, card }) => (
                    <th key={key} scope="col">
                      <Link href={`${guidePath}/${key}`} style={{ color: card.accent }}>
                        <ModelGlyph icon={card.icon} />{guide.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">One example request</th>
                  {models.map(({ key, guide }) => <td key={key}><strong>{requestCostLabel(guide.modelId)}</strong></td>)}
                </tr>
                {article.rows.map(([label, left, right]) => (
                  <tr key={label}><th scope="row">{label}</th><td>{left}</td><td>{right}</td></tr>
                ))}
                <tr>
                  <th scope="row">GPTiTi message limit</th>
                  {models.map(({ key, limit }) => <td key={key}>{limit?.toLocaleString("en-US")} characters</td>)}
                </tr>
              </tbody>
            </table>
            <p className={styles.inputNote}>Limits apply to one typed message. The <a href="#cost">cost example</a> uses the same number of tokens for both models.</p>
          </>
        )}
      </section>

      <section aria-labelledby="decision">
        {"picks" in article ? <TaskAdvice task={article} /> : (
          <>
            <h2 id="decision">How to choose between {models[0].guide.name} and {models[1].guide.name}</h2>
            {article.decisions.map(item => <div key={item.title}><h3>{item.title}</h3><p>{item.body}</p></div>)}
          </>
        )}
        <div className={css.evidence}>
          <h3>{"picks" in article ? "What the evidence shows" : "What OpenAI reports"}</h3>
          <p>{article.evidence} <a href="#sources">See the sources</a>.</p>
        </div>
      </section>

      <section aria-labelledby="cost">
        <h2 id="cost">How much do these models cost?</h2>
        <p>
          To compare prices, we use the same 30-word English prompt and a fixed token allowance
          for each model. {REQUEST_COST_DETAIL} This is the catalog’s Medium example.
          Your chat may use a different reasoning setting and a different number of tokens.
        </p>
        <CostExamples models={estimates} />
        {slug === "cheapest-ai-models-compared" && <BudgetExamples models={estimates} />}
        <p>{article.costNote}</p>
        <p className={styles.inputNote}>The calculator multiplies the rounded estimate for one independent request. Check the TITI under each answer for the actual charge.</p>
      </section>

      <section aria-labelledby="examples">
        <h2 id="examples">Test the models with the same prompts</h2>
        <p>Open a fresh chat for each model and paste the same prompt. The reference answers below are worked examples written for this guide. Use them to check each response before comparing speed and cost.</p>
        {article.examples.map(example => (
          <div key={example.title} className={css.example}>
            <h3>{example.title}</h3>
            {example.sample && <SampleFile sample={example.sample} />}
            <div className={css.prompt}>
              <p>{example.prompt}</p>
              <CopyPrompt prompt={example.prompt} />
            </div>
            <p className={css.expected}><strong>Reference answer</strong>{example.expected}</p>
            {example.code && <pre className={css.code}><code>{example.code}</code></pre>}
            <p>{example.check}</p>
          </div>
        ))}
        <div className={css.actions}>
          {models.map(({ guide }) => <TryGuideModel key={guide.modelId} modelId={guide.modelId} name={guide.name} />)}
        </div>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq">Frequently asked questions</h2>
        {article.faq.map(({ question, answer }) => (
          <details className={css.question} key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>
      <section aria-labelledby="sources">
        <h2 id="sources">Sources and further reading</h2>
        <ul className={styles.links}>
          {sources.map(({ label, url }) => <li key={url}><a href={url}>{label}</a></li>)}
        </ul>
      </section>
      <section aria-labelledby="related">
        <h2 id="related">Related comparisons</h2>
        <ul className={styles.links}>
          {related.map(([key, other]) => <li key={key}><Link href={`${guidePath}/${key}`}>{other.headline}</Link></li>)}
          {topics.map(task => <li key={task.slug}><Link href={`${guidePath}/${task.slug}`}>{task.headline}</Link></li>)}
          <li><Link href={`${guidePath}#by-task`}>Choose a model by task</Link></li>
          <li><Link href={`${guidePath}#compare-guides`}>All GPTiTi model comparisons</Link></li>
        </ul>
      </section>
    </article>
  );
}
