import Link from "next/link";
import type { ReactNode } from "react";

import { findModelCard } from "@/config/modelDiscovery";
import TryGuideModel from "./TryGuideModel";
import styles from "./ModelArticle.module.css";

type Props = {
  title: string;
  content: ReactNode;
  model?: string;
};

export default function AIModelSlugPage({ title, content, model }: Props) {
  const card = model && findModelCard(model);
  return (
    <article className={styles.article}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/ai-models-guide">AI Models Guide</Link>
      </nav>
      <h1>{title}</h1>
      {content}
      <footer className={styles.guideFooter}>
        <Link href="/ai-models-guide">Compare all nine chat models</Link>
        {card
          ? <TryGuideModel modelId={card.id} name={card.name} />
          : <Link href="/">Start a chat in GPTiti</Link>}
      </footer>
    </article>
  );
}
