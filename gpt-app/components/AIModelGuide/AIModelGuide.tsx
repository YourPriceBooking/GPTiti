import Link from "next/link";

import { modelCards } from "@/config/modelDiscovery";
import { REQUEST_COST_NOTE } from "@/config/modelPricing.config";
import { frontendUrl } from "@/config/publicSite.json";
import GuideCost from "./GuideCost";
import { comparisonGroups } from "./comparisons";
import { taskGuides } from "./taskGuides";
import taskStyles from "./TaskGuide.module.css";
import styles from "./ModelArticle.module.css";

const guidePath = "/ai-models-guide";
const directory = modelCards.flatMap(card =>
  card.group === "Chat" && card.guide ? [{ ...card, path: `${guidePath}/${card.guide}` }] : [],
);

export default function AIModelGuide() {
  const tasks = [...taskGuides.values()];
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AI Models Guide",
    url: frontendUrl + guidePath,
    inLanguage: "en",
    hasPart: tasks.map(({ headline, slug }) => ({
      "@type": "Article", headline, url: `${frontendUrl}${guidePath}/${slug}`,
    })),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: directory.length,
      itemListElement: directory.map(({ name, path }, i) => ({
        "@type": "ListItem", position: i + 1, name, url: frontendUrl + path,
      })),
    },
  };

  return (
    <article className={styles.article} aria-labelledby="guide-heading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <header>
        <h1 id="guide-heading">AI Models Guide</h1>
        <p className={styles.lead}>
          Choose a GPTiTi chat model for the job you have in mind. Each guide explains
          where the model works well, where it can fall short, and how to check its answers
          with two worked examples.
        </p>
        <nav className={styles.contents} aria-label="On this page">
          <a href="#by-task">Choose by task</a>
          <a href="#compare-models">All models</a>
          <a href="#compare-guides">Compare two models</a>
        </nav>
      </header>
      <section aria-labelledby="by-task">
        <h2 id="by-task">Choose a model by task</h2>
        <ul className={taskStyles.directory}>
          {tasks.map(({ slug, headline }) => (
            <li key={slug}>
              <Link href={`${guidePath}/${slug}`}>{headline}<span aria-hidden="true">→</span></Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="compare-models">
        <h2 id="compare-models">Compare chat models by task and cost</h2>
        <p>
          {REQUEST_COST_NOTE} Check the TITI shown beneath each reply for the actual charge.
        </p>
        <ul className={styles.directory} aria-label="Chat model guides">
          {directory.map(card => (
            <li key={card.id}>
              <h3><Link href={card.path}>{card.name}</Link></h3>
              <p>{card.detail}</p>
              <p className={styles.cost}><span>Request estimate</span> <GuideCost modelId={card.id} /></p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="compare-guides">
        <h2 id="compare-guides">Compare two models</h2>
        {comparisonGroups.map(({ heading, links }) => (
          <div key={heading}>
            <h3>{heading}</h3>
            <ul className={styles.links}>
              {links.map(({ slug, label }) => (
                <li key={slug}><Link href={`${guidePath}/${slug}`}>{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
        <h3>Earlier GPT-5 models</h3>
        <ul className={styles.links}>
          <li><Link href={`${guidePath}/compare-gpt-5-5-vs-gpt-5-4`}>GPT-5.5 vs GPT-5.4 for coding and analytical work</Link></li>
        </ul>
        <h2 id="more-help" className={styles.moreHelp}>More help choosing</h2>
        <ul className={styles.links}>
          <li><Link href={`${guidePath}/best-ai-model-for-chat`}>Which model should I use for everyday chat?</Link></li>
          <li><Link href="/">Start a chat in GPTiTi</Link></li>
        </ul>
      </section>
    </article>
  );
}
