"use client";

import { useChatCatalog } from "@/hooks/useChatCatalog";
import { effortLabel } from "@/lib/chat/reasoning";
import { CostExamples } from "./ComparisonTools";
import { guidePriceTable, guidePrices } from "./guidePricing";
import css from "./GuideCost.module.css";

export function MediumEstimate({ modelId }: { modelId: string }) {
  const amount = guidePrices(modelId, useChatCatalog()).find(row => row.effort === "medium")?.amount;
  return amount ? `≈ ${amount.toLocaleString("en-US")} TITI` : "Unavailable";
}

type Props = {
  modelIds: string[];
  calculator?: "requests" | "budget";
};

export default function GuideCost({ modelIds, calculator }: Props) {
  const catalog = useChatCatalog();
  const { rows, levels } = guidePriceTable(modelIds, catalog);
  const multiple = rows.length > 1;
  const unavailable = (id: string) => catalog.ids.includes(id) ? "Estimate unavailable" : "Model unavailable";
  if (!levels.length) return <p>{multiple ? "Estimates unavailable" : unavailable(modelIds[0])}</p>;

  return (
    <>
      <table className={css.prices}>
        <caption>Estimated TITI per request{!multiple && ` for ${rows[0].name}`}</caption>
        <thead>
          <tr>
            {multiple && <th className={css.model} scope="col">Model</th>}
            {levels.map(level => <th scope="col" key={level}>{effortLabel(level)}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, name, accent, amounts }) => (
            <tr key={id}>
              {multiple && <th scope="row"><i style={{ backgroundColor: accent }} />{name}</th>}
              {!amounts.size ? (
                <td className={css.unavailable} colSpan={levels.length}>{unavailable(id)}</td>
              ) : levels.map(level => {
                const amount = amounts.get(level);
                return (
                  <td key={level}>
                    <span aria-hidden="true">{effortLabel(level)}</span>
                    {amount === undefined
                      ? <span className={css.missing} aria-label="Not available">—</span>
                      : amount.toLocaleString("en-US")}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.some(row => row.amounts.size > 0 && row.amounts.size < levels.length) && (
        <p className={css.note}>A dash means the model does not offer that level.</p>
      )}
      {calculator && <CostExamples rows={rows} levels={levels} showBudget={calculator === "budget"} />}
    </>
  );
}
