import { isMaintenancePaused, makeMaintenanceError } from "./release/maintenance";
import { io, type Socket } from "socket.io-client";

type SocketClientOptions = {
  url: string;
  path?: string;
};

let socketSingleton: Socket | null = null;
let socketKey: string | null = null;

export function getOrCreateSocket({ url, path }: SocketClientOptions): Socket {
  const key = `${url}@@${path ?? ""}`;

  if (socketSingleton && socketKey !== key) {
    socketSingleton.disconnect();
    socketSingleton = null;
  }

  if (!socketSingleton) {
    socketSingleton = io(url, {
      path,
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10_000,
    });
    socketKey = key;
  }

  return socketSingleton;
}

export function disconnectSocket() {
  socketSingleton?.disconnect();
}

export function resetSocket(socket?: Socket) {
  if (socket && socketSingleton !== socket) return;
  socketSingleton?.disconnect();
  socketSingleton = null;
  socketKey = null;
}

export function configureSocketAuth(
  socket: Socket,
  readToken: () => string | null,
) {
  socket.auth = (authorize) => {
    const token = readToken();
    authorize(token ? { token } : {});
  };
}

export function ensureSocketConnected(
  socket: Socket,
  timeoutMs = 8000,
): Promise<void> {
  if (isMaintenancePaused()) return Promise.reject(makeMaintenanceError());
  if (socket.connected) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      socket.off("connect", onConnect);
      socket.off("connect_error", onError);
    };
    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Error) => {
      // Keep waiting while Socket.IO's Manager is still active and will retry.
      // Inactive sockets represent non-recoverable namespace/auth failures.
      if (socket.active) return;
      cleanup();
      reject(error);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timed out while connecting to chat."));
    }, timeoutMs);

    socket.once("connect", onConnect);
    socket.on("connect_error", onError);
    socket.connect();
  });
}
