import type { Socket } from "socket.io-client";
import { isSocketAuthError } from "../authError";
import { releaseCoordinator } from "./coordinator";
import { maintenance } from "./maintenance";

// A successful catalog read precedes this handshake. An expired token must
// reach the ordinary refresh path after the gate opens (refresh is a POST).
function reconnect(socket: Socket, signal: AbortSignal): Promise<boolean> {
  if (signal.aborted || maintenance.inspect().local) return Promise.resolve(false);
  if (socket.connected) return Promise.resolve(true);
  return new Promise(resolve => {
    const done = (ok: boolean) => {
      socket.off("connect", connected);
      socket.off("connect_error", failed);
      signal.removeEventListener("abort", aborted);
      resolve(ok);
    };
    const connected = () => done(true);
    const failed = (err: Error) => done(isSocketAuthError(err));
    const aborted = () => done(false);
    socket.once("connect", connected);
    socket.once("connect_error", failed);
    signal.addEventListener("abort", aborted, { once: true });
    socket.connect();
  });
}

export function attachReleaseSocket(socket: Socket, busy: () => boolean) {
  const drain = (value: unknown) => maintenance.signal("release:drain", value);
  const ready = (value: unknown) => maintenance.signal("release:ready", value);
  socket.on("release:drain", drain);
  socket.on("release:ready", ready);
  const previous = socket.io.reconnection();
  const detach = releaseCoordinator.attach({
    holdReconnect: paused => { socket.io.reconnection(paused ? false : previous); },
    closeIfIdle() {
      if ((socket.active || socket.connected) && !busy()) socket.disconnect();
    },
    reconnect: signal => reconnect(socket, signal),
  });
  return () => {
    socket.off("release:drain", drain);
    socket.off("release:ready", ready);
    detach();
  };
}
