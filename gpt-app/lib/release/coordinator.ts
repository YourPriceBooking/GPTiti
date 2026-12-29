import { createMaintenance, maintenance } from "./maintenance";

type Transport = {
  holdReconnect: (paused: boolean) => void;
  closeIfIdle: () => void;
  reconnect: (signal: AbortSignal) => Promise<boolean>;
};

type Gate = ReturnType<typeof createMaintenance>;

// A page can be signed out, restoring a session (F5), or already streaming.
// Only the last case is guaranteed to have a usable socket.
export function createCoordinator(gate: Gate, now = Date.now) {
  let transport: Transport | undefined;
  let wake: (() => void) | undefined;

  function attach(next: Transport) {
    transport = next;
    next.holdReconnect(gate.paused());
    wake?.();
    return () => {
      if (transport !== next) return;
      transport = undefined;
      next.holdReconnect(false);
      wake?.();
    };
  }

  function start(readReady: (signal: AbortSignal) => Promise<boolean>) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let flight: AbortController | undefined;
    let disposed = false;
    let retry = 0;
    let lastRevision = -1;
    function schedule(delay: number) {
      clearTimeout(timer);
      if (!disposed) timer = setTimeout(run, Math.max(0, Math.min(delay, 60_000)));
    }
    function changed() {
      transport?.holdReconnect(gate.paused());
      schedule(0);
    }
    function run() {
      if (disposed) return;
      const state = gate.inspect();
      if (state.revision !== lastRevision) {
        lastRevision = state.revision;
        retry = 0;
        flight?.abort();
      }
      if (!state.paused) {
        if (state.slot && state.slot.start > now()) schedule(state.slot.start - now());
        return;
      }
      if (state.local) {
        // An active server drain owns the close. The first window only retires
        // idle transports once active HTTP work and pending turns have settled.
        if (!state.server && !state.busy) transport?.closeIfIdle();
        schedule(Math.min(1000, (state.slot?.end ?? now() + 1000) - now()));
        return;
      }
      if (flight) return;
      const wait = Math.max(retry, state.retryAt) - now();
      if (wait > 0) return schedule(wait);
      const attempt = new AbortController();
      flight = attempt;
      const link = transport;
      const timeout = setTimeout(() => attempt.abort(), 16_000);
      const current = () => !disposed && !attempt.signal.aborted &&
        link === transport && gate.inspect().revision === state.revision;
      void (async () => {
        if (!await readReady(attempt.signal) || !current()) return;
        if (link && !await link.reconnect(attempt.signal)) return;
        if (current()) gate.complete(state.revision);
      })().catch(() => {
        // A failed check is inconclusive. Never replay a write as a probe.
      }).finally(() => {
        clearTimeout(timeout);
        flight = undefined;
        if (disposed) return;
        if (gate.inspect().revision === state.revision) retry = now() + 5000 + Math.random() * 1000;
        schedule(0);
      });
    }
    wake = changed;
    const unsubscribe = gate.subscribe(changed);
    run();
    return {
      refresh: changed,
      stop() {
        disposed = true;
        unsubscribe();
        if (wake === changed) wake = undefined;
        clearTimeout(timer);
        flight?.abort();
      },
    };
  }
  return { attach, start };
}

export const releaseCoordinator = createCoordinator(maintenance);
