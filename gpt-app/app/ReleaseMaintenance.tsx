"use client";

import { useEffect } from "react";
import { env } from "@/lib/env";
import { chatLocale } from "@/lib/chat/reasoning";
import { releaseCoordinator } from "@/lib/release/coordinator";
import { maintenance, supportsReleaseWindow } from "@/lib/release/maintenance";
import { useMaintenance } from "@/lib/release/useMaintenance";
import css from "./ReleaseMaintenance.module.css";

async function readReady(signal: AbortSignal) {
  const result = await fetch(new URL("users/get-chat-models", env.backendApiUrl), {
    signal, cache: "no-store", credentials: "omit", redirect: "error",
  });
  if (!result.ok) return false;
  const payload = await result.json();
  return payload?.success === true && Array.isArray(payload.chatModels) && payload.chatModels.length > 0;
}

export default function ReleaseMaintenance() {
  const paused = useMaintenance();
  useEffect(() => {
    const coordinator = releaseCoordinator.start(readReady);
    const canPlan = supportsReleaseWindow(location.origin);
    let checking = false, lastCheck = -Infinity;
    const controller = new AbortController();
    // Read the tiny same-origin file even in background tabs. A new frontend
    // release may schedule the first window after this bundle was loaded.
    async function readPlan() {
      if (!canPlan || checking || Date.now() - lastCheck < 10_000) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const result = await fetch("/front/release-window.json", {
          mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (!result.ok || !result.headers.get("content-type")?.includes("application/json")) return;
        const value: unknown = await result.json();
        if (controller.signal.aborted) return;
        maintenance.setWindow(value);
        coordinator.refresh();
      } catch {
        // Retain the last validated window. Its end is always bounded.
      } finally {
        checking = false;
      }
    }
    const resume = () => {
      coordinator.refresh();
      void readPlan();
    };
    const timer = canPlan ? window.setInterval(readPlan, 60_000) : undefined;
    void readPlan();
    window.addEventListener("online", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      controller.abort();
      coordinator.stop();
      window.clearInterval(timer);
      window.removeEventListener("online", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);

  if (!paused) return null;
  return (
    <div role="status" aria-live="polite" className={css.notice}>
      <span aria-hidden="true" className={css.indicator} />
      {chatLocale() === "uk"
        ? "Оновлюємо сервіс. Можна писати, надсилання тимчасово призупинено."
        : "Service update in progress. You can keep typing while sending is paused."}
    </div>
  );
}
