"use client";

import { useSelectModel } from "@/hooks/useSelectModel";
import styles from "./ModelArticle.module.css";

export default function TryGuideModel({ modelId, name }: { modelId: string; name: string }) {
  const selectModel = useSelectModel();
  return (
    <button type="button" className={styles.tryModel} onClick={() => selectModel(modelId)}>
      Try {name} in GPTiti
    </button>
  );
}
