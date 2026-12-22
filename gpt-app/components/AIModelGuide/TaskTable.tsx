import Link from "next/link";

import { ModelGlyph } from "@/components/HomePage/RightSide/NewChatModels/ModelGlyph";
import { findModelCard } from "@/config/modelDiscovery";
import { MediumEstimate } from "./GuideCost";
import { frontendUrl } from "@/config/publicSite.json";
import { modelGuides } from "./modelGuides";
import type { TaskGuide } from "./tasks/types";
import TicketTable from "./TicketTable";
import styles from "./ModelArticle.module.css";
import css from "./TaskGuide.module.css";

export function TaskTable({ task }: { task: TaskGuide }) {
  return (
    <>
      <table className={css.table} aria-label={task.headline}>
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Best for</th>
            <th scope="col">What to check</th>
            <th scope="col">Medium cost</th>
          </tr>
        </thead>
        <tbody>
          {task.picks.map(pick => {
            const guide = modelGuides.get(pick.model)!;
            const card = findModelCard(guide.modelId)!;
            return (
              <tr key={pick.model}>
                <th scope="row">
                  <a href={`#pick-${pick.model}`}>
                    <span style={{ color: card.accent }}><ModelGlyph icon={card.icon} /></span>
                    {guide.name}
                  </a>
                </th>
                <td><span aria-hidden="true">Best for</span>{pick.task}</td>
                <td><span aria-hidden="true">Check</span>{pick.caution}</td>
                <td><span aria-hidden="true">Medium</span><MediumEstimate modelId={guide.modelId} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={styles.inputNote}>
        Select a model name for guidance. See <a href="#cost">costs at every reasoning level</a>.
      </p>
    </>
  );
}

export function TaskAdvice({ task }: { task: TaskGuide }) {
  return (
    <>
      <h2 id="decision">How to choose the right model</h2>
      {task.picks.map(pick => {
        const guide = modelGuides.get(pick.model)!;
        return (
          <div key={pick.model}>
            <h3 className={css.pick} id={`pick-${pick.model}`}>
              <Link href={`/ai-models-guide/${pick.model}`}>{guide.name}</Link>
              {" · "}{pick.task}
            </h3>
            <p>{pick.advice}</p>
          </div>
        );
      })}
    </>
  );
}

const samples = {
  workbook: { file: "orders.xlsx", label: "Download the Excel workbook" },
  document: { file: "harbor-studio.pdf", label: "Download the two-page PDF" },
};

export function SampleFile({ sample }: { sample: NonNullable<TaskGuide["examples"][number]["sample"]> }) {
  if (sample === "tickets") return <TicketTable />;
  const { file, label } = samples[sample];
  return (
    <p className={css.download}>
      <a href={`${new URL(frontendUrl).pathname}/guide-samples/${file}`} download={file}>{label}</a>
      {" · "}Attach the original file in each chat before pasting the prompt.
    </p>
  );
}
