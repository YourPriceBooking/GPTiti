"use client";

import { useSyncExternalStore } from "react";
import { getAccountGeneration } from "@/lib/authSession";
import { axiosInstance } from "@/lib/axiosInstance";
import { createChatCatalogStore, initialCatalog } from "@/lib/chat/chatCatalog";
import { selectAccessTokenReady, selectIsLoggingOut, selectUser } from "@/redux/auth/selectors";
import { store } from "@/redux/store";

export type { ChatCatalog } from "@/lib/chat/chatCatalog";

const catalog = createChatCatalogStore({
  async load(signal) {
    const { data } = await axiosInstance.get("/users/get-chat-models", {
      signal, timeout: 10_000, headers: { "Cache-Control": "no-cache" },
    });
    return data;
  },
  owner() {
    const state = store.getState();
    if (selectIsLoggingOut(state)) return null;
    return `${getAccountGeneration()}:${selectAccessTokenReady(state)}:${selectUser(state)?.id ?? ""}`;
  },
  visible: () => !document.hidden,
  watch(resume, onSession) {
    const unsubscribe = store.subscribe(onSession);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  },
});

export const getChatCatalog = catalog.getSnapshot;
export const handleCatalogError = catalog.handleCatalogError;
export const ensureFreshCatalog = catalog.refreshIfStale;

export function useChatCatalog() {
  const snapshot = useSyncExternalStore(catalog.subscribe, getChatCatalog, () => initialCatalog);
  return { ...snapshot, retry: catalog.retry, refreshIfStale: catalog.refreshIfStale };
}
