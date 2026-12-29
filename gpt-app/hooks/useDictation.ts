"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { createBrowserCapture } from "@/lib/dictation/browserRecorder";
import { transcribeDictation } from "@/lib/dictation/backendTranscriber";
import { DictationSession } from "@/lib/dictation/dictationSession";
import { isMaintenancePaused } from "@/lib/release/maintenance";
import { DictationError, IDLE_DICTATION } from "@/lib/dictation/protocol";

export function useDictation(scope: string, enabled: boolean) {
  const session = useMemo(
    () => new DictationSession(createBrowserCapture, (recording, signal) => {
      // Allow recording to stop, including at the time limit. The session
      // keeps the audio for manual retry or download if uploads are paused.
      if (isMaintenancePaused()) {
        throw new DictationError("maintenance", "Recording kept. Retry transcription after the update or save the audio.");
      }
      return transcribeDictation(recording, signal);
    }),
    [],
  );
  const snapshot = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    () => IDLE_DICTATION,
  );

  // Cancel before paint on chat/project/model changes and logout. A late result
  // must never be inserted into another conversation's draft.
  useLayoutEffect(() => {
    session.cancel();
  }, [session, scope, enabled]);
  useEffect(() => () => session.cancel(), [session]);

  return {
    ...snapshot,
    start: session.start,
    finish: session.finish,
    cancel: session.cancel,
  };
}
