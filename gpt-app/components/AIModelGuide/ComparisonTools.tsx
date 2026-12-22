"use client";

import { useEffect, useRef, useState } from "react";
import { requestCostDetail } from "@/config/modelPricing.config";
import { effortLabel, type ReasoningEffort } from "@/lib/chat/reasoning";
import type { guidePriceTable } from "./guidePricing";
import css from "./Comparison.module.css";

type Estimate = { name: string; cost: number; accent: string };
type CalculatorProps = ReturnType<typeof guidePriceTable> & { showBudget: boolean };

export function CostExamples({ rows, levels, showBudget }: CalculatorProps) {
  const [count, setCount] = useState(10);
  const [selected, setSelected] = useState<ReasoningEffort>("medium");
  const level = levels.includes(selected) ? selected : levels[0];
  const models = rows.flatMap(({ name, amounts, accent }) => {
    const cost = amounts.get(level);
    return cost === undefined ? [] : [{ name, cost, accent }];
  });
  const prices = models.map(model => model.cost);
  const difference = (Math.max(...prices) - Math.min(...prices)) * count;
  return (
    <>
      <div className={css.calculator}>
        <label className={css.control}>
          Reasoning effort
          <select className={css.effort} value={level}
            onChange={event => setSelected(event.target.value as ReasoningEffort)}>
            {levels.map(value => <option key={value} value={value}>{effortLabel(value)}</option>)}
          </select>
        </label>
        <p className={css.assumptions}>{requestCostDetail(level)}</p>
        <div className={css.control}>
          <span>Example requests</span>
          <div className={css.toggle} role="group" aria-label="Number of example requests">
            {[1, 10, 100].map(n => (
              <button key={n} type="button" aria-pressed={n === count} onClick={() => setCount(n)}>{n}</button>
            ))}
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          {models.map(({ name, cost, accent }) => (
            <div className={css.amount} key={name}>
              <span><i style={{ backgroundColor: accent }} />{name}</span>
              <strong>≈ {(cost * count).toLocaleString("en-US")} TITI</strong>
            </div>
          ))}
          {models.length < rows.length && <p className={css.gap}>Only models with an estimate for {effortLabel(level)} are shown.</p>}
          {models.length > 1 && <p className={css.gap}>{difference
            ? `${models.length > 2 ? "Highest minus lowest estimate" : "Estimated difference of"} ${difference.toLocaleString("en-US")} TITI`
            : "Same total for the example token counts"}</p>}
        </div>
      </div>
      {showBudget && <BudgetExamples models={models} level={level} />}
    </>
  );
}

function BudgetExamples({ models, level }: { models: Estimate[]; level: ReasoningEffort }) {
  const [value, setValue] = useState("10000");
  const input = value.trim();
  const budget = Number(input.replace(/[,\s]/g, ""));
  const valid = /^(?:\d+|\d{1,3}(?:[,\s]\d{3})+)$/.test(input) && Number.isSafeInteger(budget);
  return (
    <div className={css.calculator}>
      <h3 className={css.budgetHeading}>How many {effortLabel(level)} requests fit your budget?</h3>
      <label className={css.control}>
        Example budget in TITI
        <input className={css.budget} type="text" inputMode="numeric" value={value}
          onChange={event => setValue(event.target.value)}
          aria-invalid={!valid} aria-describedby="budget-note" />
      </label>
      <div aria-live="polite" aria-atomic="true">
        {valid && models.map(({ name, cost, accent }) => {
          const count = Math.floor(budget / cost);
          return (
            <div className={css.amount} key={name}>
              <span><i style={{ backgroundColor: accent }} />{name}</span>
              <strong>{count.toLocaleString("en-US")} {count === 1 ? "request" : "requests"}</strong>
            </div>
          );
        })}
        <p className={css.gap} id="budget-note">{valid
          ? "Estimates use whole requests at the sample cost. Changing this example leaves your actual balance unchanged."
          : "Enter a whole number of TITI, such as 10,000."}</p>
      </div>
    </div>
  );
}

export function CopyPrompt({ prompt }: { prompt: string }) {
  const [label, setLabel] = useState("Copy prompt");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setLabel("Copied");
    } catch {
      setLabel("Select the prompt to copy it");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLabel("Copy prompt"), 2600);
  }

  return (
    <button type="button" className={css.copy} onClick={copy} aria-live="polite">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="8" y="8" width="13" height="13" rx="3" />
        <path d="M15 5V4a1 1 0 0 0-1-1H6a3 3 0 0 0-3 3v8a1 1 0 0 0 1 1h1" />
      </svg>
      {label}
    </button>
  );
}
