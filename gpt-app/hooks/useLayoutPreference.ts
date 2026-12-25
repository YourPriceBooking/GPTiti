"use client";

import { useCallback, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { selectUser } from "@/redux/auth/selectors";

// The app shell mounts after PersistGate. Keep layout choices local to this
// browser, separate from both the guest layout and other signed-in users.
export function useLayoutPreference<T>(
  name: string,
  fallback: T,
  validate: (value: unknown) => value is T,
) {
  const owner = useAppSelector(selectUser)?.id;
  const key = `gptiti:layout:${owner ? "user:" + owner : "guest"}:${name}`;
  const read = () => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (validate(value)) return { key, value };
    } catch {
      // Storage may be blocked, or a saved value may be malformed.
    }
    return { key, value: fallback };
  };
  const [preference, setPreference] = useState(read);
  if (preference.key !== key) setPreference(read());

  const save = useCallback((value: T) => {
    setPreference({ key, value });
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The mounted view still works in browsers with storage disabled.
    }
  }, [key]);

  return [preference.value, save] as const;
}
