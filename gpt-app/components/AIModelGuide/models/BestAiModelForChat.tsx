import Link from "next/link";

import { REQUEST_COST_NOTE } from "@/config/modelPricing.config";
import GuideCost from "../GuideCost";
import styles from "../ModelArticle.module.css";

export default function BestAiModelForChat() {
  return (
    <>
      <p className={styles.lead}>
        Start with the result you need. A short reply, a careful summary and a project
        handoff ask different things of a chat model. These three starting points cover
        common conversations in GPTiTi.
      </p>
      <section>
        <h2>GPT-5.4 Mini for quick edits and summaries</h2>
        <p>
          Give Mini a paragraph to shorten, a small function
          to fix or a short set of notes to summarize. Tell it which details must survive.
          A two-bullet handoff is easy to check against the notes for names, times and
          unresolved questions.
        </p>
        <p className={styles.cost}><span>Request estimate</span> <strong><GuideCost modelId="gpt-5.4-mini" /></strong></p>
        <p><Link href="/ai-models-guide/gpt-5-4-mini">See GPT-5.4 Mini examples</Link></p>
      </section>
      <section>
        <h2>GPT-6 Luna for a brief reply or translation</h2>
        <p>
          GPTiTi starts with Luna unless you have a saved model choice.
          Give Luna the message, the intended audience and the language you want back.
          For a delivery question, ask for one polite sentence that preserves the order
          number and leaves any unconfirmed date open. This works especially well when
          you can reuse the same instructions for several short messages.
        </p>
        <p className={styles.cost}><span>Request estimate</span> <strong><GuideCost modelId="gpt-6-luna" /></strong></p>
        <p><Link href="/ai-models-guide/gpt-6-luna">See GPT-6 Luna examples</Link></p>
      </section>
      <section>
        <h2>GPT-6.2 Sol for a conversation with several steps</h2>
        <p>
          Use Sol when the next answer needs to build on the previous one. For example,
          turn meeting notes into a task list, revise it after a deadline moves, then draft
          an update. Check that owners, dependencies and tentative dates agree in both
          the plan and the message.
        </p>
        <p className={styles.cost}><span>Request estimate</span> <strong><GuideCost modelId="gpt-6.2-sol" /></strong></p>
        <p><Link href="/ai-models-guide/gpt-6-2-sol">See GPT-6.2 Sol examples</Link></p>
      </section>
      <section>
        <h2>How to choose for your next chat</h2>
        <p>
          Check what the current answer leaves unresolved. For a report with figures that
          need reconciling, open the <Link href="/ai-models-guide/gpt-5-4">GPT-5.4 guide</Link>.
          For a bug involving several callers, try the <Link href="/ai-models-guide/gpt-5-5">GPT-5.5 guide</Link>.
        </p>
        <p>
          {REQUEST_COST_NOTE} Check the TITI shown beneath each reply for the actual charge.
        </p>
      </section>
    </>
  );
}
