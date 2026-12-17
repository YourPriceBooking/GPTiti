import Link from "next/link";

import { REQUEST_COST_NOTE } from "@/config/modelPricing.config";
import GuideCost from "../GuideCost";
import styles from "../ModelArticle.module.css";

export default function CompareGpt55VsGpt54() {
  return (
    <>
      <p className={styles.lead}>
        Choose GPT-5.5 when a change crosses several parts of a codebase. Choose GPT-5.4
        when the deliverable is a checked calculation, a spreadsheet formula or a report
        someone needs to trace back to the data.
      </p>
      <section>
        <h2>When GPT-5.5 is a better fit</h2>
        <p>
          A form saves a valid value, the API returns it, yet the screen shows a different
          value after reload. Give GPT-5.5 the input, the expected result and the relevant
          snippets from each file. Ask where the value first changes, which callers depend
          on that behavior and which regression test would catch it. Run the proposed test
          before accepting the fix.
        </p>
        <p><Link href="/ai-models-guide/gpt-5-5">Read the GPT-5.5 debugging and refactoring guide</Link></p>
      </section>
      <section>
        <h2>When GPT-5.4 is a better fit</h2>
        <p>
          Two teams report different completion rates and you need one figure for the weekly
          report. Give GPT-5.4 the counts behind both rates, their units and the reporting
          period. Ask it to write the formula, work through one row and explain the denominator.
          Recalculate the total in the sheet before using the summary.
        </p>
        <p><Link href="/ai-models-guide/gpt-5-4">Read the GPT-5.4 spreadsheet and reporting guide</Link></p>
      </section>
      <section>
        <h2>How do they compare for writing and business work?</h2>
        <p>
          For a recurring weekly report, give GPT-5.4 the verified figures and last week’s
          format. Ask for each new claim to identify the row or note that supports it.
          The same approach works for a short script that prepares the next report when
          you can supply a sample input and the expected rows.
        </p>
        <p>
          For a migration proposal, GPT-5.5 can help trace how a change affects engineering,
          support and existing customers. Give it the current specification and the proposed
          changes. Ask for a draft with each unresolved decision tied to an affected reader.
          Have those readers check the assumptions before circulating the proposal.
        </p>
      </section>
      <section>
        <h2>Estimated request costs in TITI</h2>
        <ul className={styles.links}>
          <li>GPT-5.5 <strong><GuideCost modelId="gpt-5.5" /></strong></li>
          <li>GPT-5.4 <strong><GuideCost modelId="gpt-5.4" /></strong></li>
        </ul>
        <p>
          {REQUEST_COST_NOTE} For a comparison on your own task,
          give each model the same input and output requirements. Review the results against
          the same acceptance check and use the TITI shown under each response to compare
          the actual charges.
        </p>
      </section>
      <section>
        <h2>What if the task fits in one paragraph?</h2>
        <p>
          If you only need a small function fixed or a short passage edited, start with
          <Link href="/ai-models-guide/gpt-5-4-mini"> GPT-5.4 Mini</Link>. Escalate when you can
          describe what the first answer missed, such as an unseen caller or a calculation
          whose assumptions need auditing.
        </p>
      </section>
    </>
  );
}
