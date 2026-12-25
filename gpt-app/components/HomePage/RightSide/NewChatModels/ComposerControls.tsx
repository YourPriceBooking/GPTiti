"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { createModelPanels } from "./modelPanels";

type Controls = { mic: HTMLButtonElement; busy: boolean };
const ControlsContext = createContext<Controls | null>(null);
const RegisterContext = createContext<Dispatch<SetStateAction<Controls | null>> | null>(null);
const PanelsContext = createContext<ReturnType<typeof createModelPanels> | null>(null);

export function ComposerControlsProvider({ children }: { children: ReactNode }) {
  const [controls, register] = useState<Controls | null>(null);
  const [panels] = useState(createModelPanels);
  return <RegisterContext.Provider value={register}>
    <PanelsContext.Provider value={panels}>
      <ControlsContext.Provider value={controls}>{children}</ControlsContext.Provider>
    </PanelsContext.Provider>
  </RegisterContext.Provider>;
}

export function useModelPanels() {
  const panels = useContext(PanelsContext);
  if (!panels) throw new Error("Model panels require ComposerControlsProvider");
  return panels;
}

export const useComposerControls = () => useContext(ControlsContext);

// The shell's picker also opens on pages without a composer. Only offer
// dictation when a mounted editor can handle its normal recording/login flow.
export function useRegisterComposer(busy: boolean) {
  const register = useContext(RegisterContext);
  const micRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const mic = micRef.current;
    if (!mic || !register) return;
    register({ mic, busy });
    return () => register(current => current?.mic === mic ? null : current);
  }, [register, busy]);
  return micRef;
}
