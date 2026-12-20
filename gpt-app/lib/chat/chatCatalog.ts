import { readChatCatalog, type ModelCard, type ModelOptions } from "../../config/modelDiscovery";

export type ChatCatalog = {
  ids: readonly string[];
  chat: readonly ModelCard[];
  status: "loading" | "ready" | "error";
  modelSwitchEnabled: boolean;
  options: Readonly<Record<string, ModelOptions>>;
  lastSuccess: number;
};

const ttl = 60_000;
const noSwitch = { modelSwitchEnabled: false, options: Object.create(null) };
export const initialCatalog: ChatCatalog = {
  ...noSwitch, ids: [], chat: [], status: "loading", lastSuccess: 0,
};

type CatalogSource = {
  load(signal: AbortSignal): Promise<unknown>;
  owner(): string | null;
  visible(): boolean;
  watch(onVisibilityOrResume: () => void, onSession: () => void): () => void;
};

// One cache and one polling clock per tab, independent of how many pickers are mounted.
export function createChatCatalogStore(source: CatalogSource) {
  let snapshot = initialCatalog;
  let owner: string | null | undefined;
  let inflight: Promise<ChatCatalog> | undefined;
  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopWatching: (() => void) | undefined;
  const listeners = new Set<() => void>();

  function getSnapshot() {
    return source.owner() === owner ? snapshot : initialCatalog;
  }

  function publish(next: ChatCatalog) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function invalidate(next: ChatCatalog) {
    clearTimeout(timer);
    controller?.abort();
    inflight = undefined;
    publish(next);
  }

  function schedule() {
    clearTimeout(timer);
    if (!listeners.size || !source.visible() || owner === null || inflight) return;
    const delay = snapshot.status === "ready" ? Math.max(0, snapshot.lastSuccess + ttl - Date.now()) : ttl;
    timer = setTimeout(resume, delay);
  }

  function refresh(force = false): Promise<ChatCatalog> {
    const session = source.owner();
    if (owner !== session) {
      owner = session;
      invalidate(initialCatalog);
    }
    if (owner === null) return Promise.resolve(initialCatalog);
    if (inflight) return inflight;
    if (!force && snapshot.status === "ready" && Date.now() - snapshot.lastSuccess < ttl) {
      return Promise.resolve(snapshot);
    }

    clearTimeout(timer);
    controller = new AbortController();
    const { signal } = controller;
    inflight = source.load(signal).then(readChatCatalog).then(
      catalog => ({ ...catalog, status: "ready" as const, lastSuccess: Date.now() }),
      () => ({ ...snapshot, status: "error" as const }),
    ).then(next => {
      // Even an adapter that ignores abort must not return a new user's choices to an old send.
      if (signal.aborted) return initialCatalog;
      inflight = undefined;
      controller = undefined;
      if (owner !== source.owner()) {
        // An unmounted tab has no session listener. Release this request even if the owner returns.
        owner = undefined;
        publish(initialCatalog);
        return initialCatalog;
      }
      publish(next);
      schedule();
      return next;
    });
    return inflight;
  }

  function resume() {
    if (source.visible()) void refresh();
    schedule();
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    if (listeners.size === 1) {
      stopWatching = source.watch(resume, () => {
        if (owner !== source.owner()) void refresh();
      });
      void refresh();
      schedule();
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        clearTimeout(timer);
        stopWatching?.();
      }
    };
  }

  function handleCatalogError(code: string) {
    if (code === "MODEL_SWITCH_DISABLED") {
      invalidate({ ...getSnapshot(), ...noSwitch, status: "loading" });
    } else if (code !== "MODEL_NOT_AVAILABLE" && code !== "UNSUPPORTED_REASONING_EFFORT") {
      return Promise.resolve(getSnapshot());
    }
    return refresh(true);
  }

  return {
    subscribe, getSnapshot, handleCatalogError,
    retry: () => refresh(true),
    refreshIfStale: () => refresh(),
  };
}
