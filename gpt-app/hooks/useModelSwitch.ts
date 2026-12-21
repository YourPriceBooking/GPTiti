"use client";

import { createContext, useContext } from "react";
import type { ReasoningEffort } from "@/lib/chat/reasoning";

type ModelSwitch = {
  enabled: boolean;
  modelId: string;
  effort: ReasoningEffort | undefined;
  selectModel: (modelId: string) => void;
  selectEffort: (effort: ReasoningEffort) => void;
  selectModelEffort: (modelId: string, reasoningEffort: ReasoningEffort) => boolean;
  busy: boolean;
  textLength: number;
  imageCount: number;
  blocked: boolean;
  rollback: boolean;
  acceptLegacy: () => void;
};

export const ModelSwitchContext = createContext<ModelSwitch>({
  enabled: false, modelId: "", effort: undefined, busy: false, blocked: false, rollback: false, textLength: 0, imageCount: 0,
  selectModel: () => {}, selectEffort: () => {}, selectModelEffort: () => false, acceptLegacy: () => {},
});

export function useModelSwitch() {
  return useContext(ModelSwitchContext);
}
