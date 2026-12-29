"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Socket } from "socket.io-client";

import { clearAccessToken, readAccessToken } from "@/lib/authTokenVault";
import { isSocketAuthError } from "@/lib/authError";
import { runSingleFlightRefresh } from "@/lib/authSession";
import { isActiveChatTurn } from "@/lib/chat/chatDelivery";
import {
  isMaintenancePaused,
  notifyMaintenance,
  subscribeMaintenance,
} from "@/lib/release/maintenance";
import { attachReleaseSocket } from "@/lib/release/socketTransport";
import { store } from "@/redux/store";
import { env } from "@/lib/env";
import {
  configureSocketAuth,
  getOrCreateSocket,
  resetSocket,
} from "@/lib/socketClient";
import { refreshUser } from "@/redux/auth/operations";
import { refreshError } from "@/redux/auth/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  selectAccessTokenReady,
  selectIsLoggedIn,
} from "@/redux/auth/selectors";

type SocketStatus = "disabled" | "disconnected" | "connecting" | "connected" | "error";

type SocketContextValue = {
  socket: Socket | null;
  status: SocketStatus;
  lastError: string | null;
};

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

function resolveSocketConfig() {
  if (!env.socketUrl) return null;
  return { url: env.socketUrl, path: env.socketPath ?? undefined };
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const accessTokenReady = useAppSelector(selectAccessTokenReady);
  const [socketConfig] = useState(resolveSocketConfig);
  const allowGuest = env.socketAllowGuest;
  const authRecoveryAttemptedRef = useRef(false);

  const [status, setStatus] = useState<SocketStatus>(() =>
    socketConfig ? "disconnected" : "disabled"
  );
  const [lastError, setLastError] = useState<string | null>(null);

  const [socket, setSocket] = useState<Socket | null>(() =>
    socketConfig ? getOrCreateSocket(socketConfig) : null,
  );

  useEffect(() => {
    if (!socketConfig) {
      if (process.env.NODE_ENV !== "production") {
        
        console.warn(
          "Socket.IO disabled: NEXT_PUBLIC_SOCKET_URL is not set (optionally set NEXT_PUBLIC_SOCKET_PATH)."
        );
      }
      return;
    }

    if (!socket) return;
    const liveSocket = socket;
    let disposed = false;
    let authRecoveryStarted = false;
    let deferredAuth = false;

    const onConnect = () => {
      deferredAuth = false;
      authRecoveryAttemptedRef.current = false;
      setStatus("connected");
      setLastError(null);
    };

    const onDisconnect = () => {
      setStatus("disconnected");
    };

    const recoverAuth = () => {
      if (authRecoveryStarted || !isLoggedIn || !accessTokenReady) return;
      if (isMaintenancePaused()) {
        deferredAuth = true;
        return;
      }
      deferredAuth = false;
      authRecoveryStarted = true;

      if (authRecoveryAttemptedRef.current) {
        clearAccessToken();
        dispatch(refreshError());
        return;
      }

      authRecoveryAttemptedRef.current = true;
      void runSingleFlightRefresh(() => dispatch(refreshUser()).unwrap())
        .then(() => {
          if (disposed) return;
          resetSocket(liveSocket);
          setSocket(getOrCreateSocket(socketConfig));
        })
        .catch(() => {
          // A maintenance response defers refresh instead of expiring the account.
          if (isMaintenancePaused()) {
            authRecoveryStarted = false;
            authRecoveryAttemptedRef.current = false;
            deferredAuth = true;
          }
        });
    };

    const onConnectError = (err: unknown) => {
      if (notifyMaintenance((err as { data?: unknown })?.data)) {
        setStatus("disconnected");
        setLastError(null);
        return;
      }
      setStatus("error");
      setLastError(err instanceof Error ? err.message : String(err));
      if (isSocketAuthError(err)) recoverAuth();
    };
    const unsubscribe = subscribeMaintenance(() => {
      if (deferredAuth && !isMaintenancePaused()) recoverAuth();
    });
    liveSocket.on("connect", onConnect);
    liveSocket.on("disconnect", onDisconnect);
    liveSocket.on("connect_error", onConnectError);

    return () => {
      disposed = true;
      unsubscribe();
      liveSocket.off("connect", onConnect);
      liveSocket.off("disconnect", onDisconnect);
      liveSocket.off("connect_error", onConnectError);
    };
  }, [accessTokenReady, dispatch, isLoggedIn, socket, socketConfig]);

  useEffect(() => {
    if (!socketConfig) return;

    if (!socket) return;
    const liveSocket = socket;

    if ((!isLoggedIn || !accessTokenReady) && !allowGuest) {
      liveSocket.disconnect();
      return;
    }

    // Socket.IO invokes this callback for every handshake/reconnect, so a
    // refreshed token is never captured in a stale React closure.
    configureSocketAuth(liveSocket, readAccessToken);

    const detach = attachReleaseSocket(liveSocket, () =>
      Object.values(store.getState().chat.pendingTurns).some(turn =>
        isActiveChatTurn(turn) || turn.status === "delivery_unknown"),
    );
    if (!isMaintenancePaused()) liveSocket.connect();

    return () => {
      detach();
      // keep singleton instance, but stop network activity if provider unmounts
      liveSocket.disconnect();
    };
  }, [socket, socketConfig, isLoggedIn, accessTokenReady, allowGuest]);

  const value = useMemo<SocketContextValue>(
    () => ({ socket, status, lastError }),
    [socket, status, lastError]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within SocketProvider");
  return ctx;
}
