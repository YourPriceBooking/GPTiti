import deployed from "../../public/release-window.json";

type WindowSlot = { start: number; end: number };
type Listener = () => void;
const origins = ["https://test.gptiti.com", "https://gptiti.com"];
export const supportsReleaseWindow = (origin: string) => origins.includes(origin);

function utc(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return NaN;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value.slice(0, -1) + ".000Z"
    ? time : NaN;
}

// One deployment can serve both sites. A plan has authority on exactly one origin.
// Undefined means ignore malformed input, null explicitly clears the window.
export function readReleaseWindow(value: unknown, origin: string): WindowSlot | null | undefined {
  if (!supportsReleaseWindow(origin) || !value || typeof value !== "object" || !("window" in value)) return;
  const slot = value.window;
  if (slot === null) return null;
  if (!slot || typeof slot !== "object" || !("origin" in slot) ||
      !("start" in slot) || !("end" in slot)) return;
  if (typeof slot.origin !== "string" || !supportsReleaseWindow(slot.origin)) return;
  if (slot.origin !== origin) return null;
  const start = utc(slot.start), end = utc(slot.end);
  if (start < end && end - start <= 600_000) return { start, end };
}

export function makeMaintenanceError() {
  return Object.assign(new Error("MAINTENANCE"), { code: "MAINTENANCE" as const });
}

export function createMaintenance(origin: string, now = Date.now, random = Math.random) {
  let slot = readReleaseWindow(deployed, origin);
  let local = false, server = false, paused = false;
  let epoch = 0, revision = 0, retryAt = 0, work = 0;
  const listeners = new Set<Listener>();
  const jitter = () => Math.floor(random() * 1000);
  const inWindow = () => !!slot && now() >= slot.start && now() < slot.end;
  const publish = () => listeners.forEach(listener => listener());

  function hold(delay: number) {
    revision++;
    if (!paused) epoch++;
    paused = true;
    retryAt = now() + delay + jitter();
    publish();
  }

  function tick() {
    const active = inWindow();
    if (active !== local) {
      local = active;
      // A time window ending is not proof the new backend is accepting requests.
      hold(server ? Math.max(0, retryAt - now()) : 0);
    }
  }

  function notify(data: unknown) {
    if (!data || typeof data !== "object") return false;
    const notice = data as { code?: unknown; error?: unknown; retryAfterMs?: unknown };
    if (notice.code !== "MAINTENANCE" && notice.error !== "MAINTENANCE") return false;
    const delay = notice.retryAfterMs;
    server = true;
    hold(typeof delay === "number" && Number.isInteger(delay) && delay >= 1000 && delay <= 60000
      ? delay : 5000);
    return true;
  }

  return {
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setWindow(value: unknown) {
      const next = readReleaseWindow(value, origin);
      if (next === undefined) return;
      slot = next;
      tick();
    },
    paused: () => paused || inWindow(),
    epoch: () => epoch,
    notify,
    signal(event: "release:drain" | "release:ready", value: unknown) {
      if (!value || typeof value !== "object" || !("v" in value) || value.v !== 1) return;
      if (event === "release:drain") notify({ ...value, code: "MAINTENANCE" });
      else if (server) {
        server = false;
        hold(0);
      }
    },
    track() {
      work++;
      let done = false;
      return () => {
        if (done) return;
        done = true;
        work--;
        if (!work && paused) publish();
      };
    },
    inspect() {
      tick();
      return { local, server, paused, revision, retryAt, busy: work > 0, slot };
    },
    complete(token: number) {
      tick();
      if (revision !== token || !paused || local || now() < retryAt) return false;
      paused = false;
      server = false;
      revision++;
      publish();
      return true;
    },
  };
}

export const maintenance = createMaintenance(typeof window === "undefined" ? "" : window.location.origin);
export const isMaintenancePaused = maintenance.paused;
export const maintenanceEpoch = maintenance.epoch;
export const notifyMaintenance = maintenance.notify;
export const subscribeMaintenance = maintenance.subscribe;
export const trackMaintenanceWork = maintenance.track;

// Reloading a draining tab must not race an auth refresh against a closed
// backend. Store only a short-lived per-tab hint, never a token or a command.
export function rememberPause(gate: ReturnType<typeof createMaintenance>, storage: Pick<Storage, "getItem" | "setItem" | "removeItem">, now = Date.now) {
  const key = "gptiti:maintenance:started";
  try {
    const elapsed = now() - Number(storage.getItem(key) ?? NaN);
    if (elapsed >= 0 && elapsed < 600_000 && !gate.paused()) gate.notify({ code: "MAINTENANCE" });
  } catch { /* Session storage can be disabled. */ }
  function save() {
    try {
      if (gate.paused()) storage.setItem(key, String(now()));
      else storage.removeItem(key);
    } catch { /* In-memory protection remains active. */ }
  }
  save();
  return gate.subscribe(save);
}

if (typeof window !== "undefined") {
  try { rememberPause(maintenance, window.sessionStorage); } catch { /* Restricted storage. */ }
}
