"use client";

import { cannotResumePreparation } from '@/lib/files/preparationFailure';
import { loadFileLimits, getPreparation, startPreparation, cancelPreparation } from "@/lib/files/api";
import { checkSavedPreparation, prepareInBackground } from "@/lib/files/backgroundPreparation";
import { preparationDraftKey, encodePreparationDraft, readPreparationDraft, type PreparationDraft } from "@/lib/files/preparationDraft";
import { validateServerFiles, usesBackgroundOcr, type FileLimits } from "@/lib/files/limits";
import { selectUser } from "@/redux/auth/selectors";
import { AttachmentPreparation, preparationErrorMessage, type PreparationProgress } from "@/lib/files/preparation";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSocket } from "@/context/SocketContext";
import { api } from "@/helpers/api";
import { getAccountGeneration, getAuthGeneration, isCurrentAuthGeneration } from "@/lib/authSession";
import { handleCatalogError } from "@/hooks/useChatCatalog";
import { chatLocale, type ReasoningEffort } from "@/lib/chat/reasoning";
import { catalogRejection, preserveRejectedDraft, rejectionMessage, sendTurnWithRecovery } from "@/lib/chat/sendDelivery";
import { fetchConversationMessages } from "@/redux/chat/operations";
import {
  CHAT_ACK_TIMEOUT_MS,
  CHAT_CONNECTION_LOST,
  CHAT_DELIVERY_UNKNOWN,
  CHAT_RETRY_EVENT,
  CHAT_STATUS_EVENT,
  ChatServerEvent,
  classifyChatError,
  isBalanceError,
  type BalanceNotice,
  createClientMessageId,
  makeChatRetryEnvelope,
  makeChatStatusEnvelope,
  readChatEndEvent,
  readChatErrorEvent,
  readChatRetryAck,
  readChatStatusAck,
  readChatStreamEvent,
  type ChatEndEvent,
  type ChatErrorEvent,
  type ChatProtocolError,
  type ChatStreamEvent,
  type ChatTurnSnapshot,
} from "@/lib/chat/chatProtocol";
import {
  classifyStreamSequence,
  emitWithAck,
  fingerprintLocalFiles,
  isActiveChatTurn,
  isSamePendingRequest,
  matchesPendingTurnEvent,
  selectPendingTurnRecovery,
  selectPendingTurnRetryAction,
  type AckSocket,
} from "@/lib/chat/chatDelivery";
import { createTurnCanceller, isTerminalTurn, reconcileTurnSnapshot, selectStoppableTurn, STOP_UNCONFIRMED } from "@/lib/chat/chatCancellation";
import { selectChatStatus, selectPendingTurns } from "@/redux/chat/selectors";
import {
  appendPendingTurnChunk,
  completePendingTurn,
  failPendingTurn,
  markPendingTurnDeliveryUnknown,
  markPendingTurnsSyncing,
  reconcilePendingTurn,
  registerPendingTurn,
  rejectPendingTurn,
  restartPendingTurnDelivery,
} from "@/redux/chat/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { refreshCurrentBalance } from "@/redux/tokens/operations";
import type { PendingChatTurn } from "@/types/types";
import { ensureSocketConnected } from "@/lib/socketClient";
import {
  isMaintenancePaused, maintenanceEpoch, notifyMaintenance, subscribeMaintenance, trackMaintenanceWork,
} from "@/lib/release/maintenance";

const mayWrite = (epoch: number) => !isMaintenancePaused() && maintenanceEpoch() === epoch;

const TURN_ALREADY_RUNNING = "Wait for the current response to finish.";
const INVALID_SERVER_RESPONSE = "Chat server returned an invalid response.";

import { accountPreparation } from "@/lib/files/preparation";
import { LIBRARY_ENABLED } from "@/lib/files/library";
import { asUploadedFile, libraryInput, type LibraryFile } from "@/lib/files/library";
import { getLibraryFile } from "@/lib/files/libraryApi";

export type SendChatMessageArgs = {
  conversationId: string;
  modelId: string;
  reasoningEffort?: ReasoningEffort;
  text: string;
  imageUrls: string[];
  imageFiles: File[];
  libraryFiles?: LibraryFile[];
  restoredPreparation?: PreparationDraft;
  continueReadingId?: string;
};

export type ChatStream = {
  streamBusy: boolean;
  ensureConnectionReady: () => Promise<boolean>;
  sendMessage: (args: SendChatMessageArgs) => Promise<boolean>;
  retryLastMessage: (chatId: string) => Promise<boolean>;
  cancelLastPendingMessage: (chatId: string) => void;
  stopResponse: (chatId: string) => Promise<boolean>;
  getStopState: (chatId: string | null) => "ready" | "stopping" | null;
  balanceNotice: BalanceNotice | null;
  dismissBalanceNotice: () => void;
  fileProgress: PreparationProgress | null;
  recoveredPreparation: PreparationDraft | null;
  resumePreparation: () => Promise<boolean>;
  discardPreparation: () => void;
  stopPreparation: () => Promise<void>;
  fileWarnings: string[];
  dismissFileWarnings: () => void;
  streamError: string | null;
  clearStreamError: () => void;
};

type AcceptanceWaiter = (error?: ChatProtocolError) => void;
type SequenceState = { attempt: number; lastSeq: number };

const isBlockingTurn = (turn: PendingChatTurn) =>
  isActiveChatTurn(turn) || turn.status === "delivery_unknown";

export function useChatStream(): ChatStream {
  const dispatch = useAppDispatch();
  const pendingTurns = useAppSelector(selectPendingTurns);
  const chatListStatus = useAppSelector(selectChatStatus);
  const { socket } = useSocket();

  const userId = useAppSelector(selectUser)?.id;
  const accountGeneration = getAccountGeneration();
  const [recoveredState, setRecoveredState] = useState<PreparationDraft | null>(null);
  const recoveredPreparation = recoveredState?.owner === userId ? recoveredState : null;
  const cancellingPreparation = useRef(false);
  const activePreparationId = useRef<string | null>(null);
  const preparationRef = useRef(new AttachmentPreparation());
  const preparationAbortRef = useRef<AbortController | null>(null);
  const [preparingFiles, setPreparingFiles] = useState(false);
  const [retryingGeneration, setRetryingGeneration] = useState(false);
  const [fileProgress, setFileProgress] = useState<PreparationProgress | null>(null);
  const [warningState, setWarningState] = useState<{owner?: string; names: string[]}>({names: []});
  const fileWarnings = warningState.owner === userId ? warningState.names : [];
  const dismissFileWarnings = useCallback(() => setWarningState({names: []}), []);
  useEffect(() => {
    preparationRef.current = LIBRARY_ENABLED ? accountPreparation(userId) : new AttachmentPreparation();
    const recovery = new AbortController();
    const stillSaved = (clientMessageId: string) => {
      try { return userId && readPreparationDraft(sessionStorage.getItem(preparationDraftKey(userId)), userId)?.clientMessageId === clientMessageId; }
      catch { return false; }
    };
    setRecoveredState(null);
    if (userId) {
      try {
        const draft = readPreparationDraft(sessionStorage.getItem(preparationDraftKey(userId)), userId);
        if (draft) {
          const ids = draft.files.filter(f => f.mimetype === 'application/pdf' || ['image/png','image/jpeg','image/webp'].includes(f.mimetype)).map(f => f.fileId!);
          void checkSavedPreparation(ids, id => getPreparation(id, draft.modelId, recovery.signal)).then(() => {
            if (!recovery.signal.aborted && stillSaved(draft.clientMessageId)) setRecoveredState(draft);
          }).catch(error => {
            if (recovery.signal.aborted || !stillSaved(draft.clientMessageId)) return;
            if (cannotResumePreparation(error)) {
              try { sessionStorage.removeItem(preparationDraftKey(userId)); } catch { /* storage unavailable */ }
              setStreamError(preparationErrorMessage(error) + ' This saved preparation cannot continue. Choose a supported file.');
            } else setRecoveredState(draft); // Offline/unknown status is not a permanent rejection.
          });
        }
      } catch { setRecoveredState(null); }
    }
    return () => { recovery.abort(); preparationAbortRef.current?.abort(); };
  }, [userId]);

  const pendingTurnsRef = useRef(pendingTurns);
  const acceptanceWaitersRef = useRef(
    new Map<string, Set<AcceptanceWaiter>>(),
  );
  const sequenceRef = useRef(new Map<string, SequenceState>());
  const recoveryInFlightRef = useRef(new Set<string>());
  const deliveryPromisesRef = useRef(new Map<string, Promise<boolean>>());
  const statusPromisesRef = useRef(new Map<string, Promise<boolean>>());
  const generationRetryInFlightRef = useRef(new Set<string>());
  const chunkQueueRef = useRef<ChatStreamEvent[]>([]);
  const chunkFrameRef = useRef<number | null>(null);

  const [balanceNotice, setBalanceNotice] = useState<BalanceNotice | null>(null);
  const dismissBalanceNotice = useCallback(() => setBalanceNotice(null), []);

  const [stoppingTurnIds, setStoppingTurnIds] = useState<string[]>([]);
  const [streamError, setStreamError] = useState<string | null>(null);

  useEffect(() => {
    pendingTurnsRef.current = pendingTurns;
  }, [pendingTurns]);

  const clearStreamError = useCallback(() => setStreamError(null), []);

  const handleLocalError = useCallback(
    (error: unknown) => {
      const outcome = classifyChatError(error);
      if (outcome.reason === "auth-expired") {
        setStreamError(CHAT_CONNECTION_LOST);
        return;
      }
      setStreamError(outcome.message);
    },
    [],
  );

  const ensureConnectionReady = useCallback(async () => {
    if (isMaintenancePaused()) return false;
    const epoch = maintenanceEpoch();
    if (!socket) {
      setStreamError(CHAT_CONNECTION_LOST);
      return false;
    }
    try {
      await ensureSocketConnected(socket);
      if (!mayWrite(epoch)) return false;
      setStreamError(null);
      return true;
    } catch (error) {
      handleLocalError(error);
      return false;
    }
  }, [handleLocalError, socket]);

  const signalAccepted = useCallback((clientMessageId: string, error?: ChatProtocolError) => {
    const waiters = acceptanceWaitersRef.current.get(clientMessageId);
    if (!waiters) return;
    for (const waiter of waiters) waiter(error);
    acceptanceWaitersRef.current.delete(clientMessageId);
  }, []);

  const createAcceptanceWaiter = useCallback((clientMessageId: string) => {
    let resolvePromise: AcceptanceWaiter = () => undefined;
    const promise = new Promise<ChatProtocolError | undefined>((resolve) => {
      resolvePromise = resolve;
    });
    const waiters =
      acceptanceWaitersRef.current.get(clientMessageId) ??
      new Set<AcceptanceWaiter>();
    waiters.add(resolvePromise);
    acceptanceWaitersRef.current.set(clientMessageId, waiters);
    return {
      promise,
      cleanup: () => {
        const current = acceptanceWaitersRef.current.get(clientMessageId);
        current?.delete(resolvePromise);
        if (current?.size === 0) {
          acceptanceWaitersRef.current.delete(clientMessageId);
        }
      },
    };
  }, []);

  const rememberSnapshot = useCallback((snapshot: ChatTurnSnapshot) => {
    const existing = pendingTurnsRef.current[snapshot.clientMessageId];
    if (existing) {
      if (snapshot.status === "completed") {
        const next = { ...pendingTurnsRef.current };
        delete next[snapshot.clientMessageId];
        pendingTurnsRef.current = next;
      } else {
        pendingTurnsRef.current = {
          ...pendingTurnsRef.current,
          [snapshot.clientMessageId]: {
            ...existing,
            turnId: snapshot.turnId,
            status: snapshot.status,
            attempt: snapshot.attempt,
            lastAppliedSeq: snapshot.lastSeq,
            cancelRequested: snapshot.cancelRequested,
            partialContent:
              snapshot.assistantMessage?.content ?? snapshot.partialContent,
            retryable: snapshot.error?.retryable ?? false,
            errorCode: snapshot.error?.code,
            errorMessage: snapshot.error?.message,
          },
        };
      }
    }
    sequenceRef.current.set(snapshot.clientMessageId, {
      attempt: snapshot.attempt,
      lastSeq: snapshot.lastSeq,
    });
  }, []);

  const showProtocolError = useCallback((error: ChatProtocolError, requestRejected = false) => {
    if (isBalanceError(error)) {
      setBalanceNotice({ error, requestRejected });
      setStreamError(null);
      return;
    }
    if (catalogRejection(error.code)) void handleCatalogError(error.code);
    setStreamError(rejectionMessage(error, chatLocale()));
  }, []);

  const applySnapshot = useCallback(
    (snapshot: ChatTurnSnapshot) => {
      const previous = pendingTurnsRef.current[snapshot.clientMessageId];
      const reconciled = reconcileTurnSnapshot(previous, snapshot);
      if (!reconciled) return;
      snapshot = reconciled;
      signalAccepted(snapshot.clientMessageId, snapshot.error ?? undefined);
      if (snapshot.error && previous?.status !== "failed" &&
          (isBalanceError(snapshot.error) || preserveRejectedDraft(snapshot.error.code))) {
        showProtocolError(snapshot.error);
      }
      rememberSnapshot(snapshot);
      dispatch(reconcilePendingTurn(snapshot));
      setStreamError(current => {
        if (current === CHAT_DELIVERY_UNKNOWN) return null;
        if (current === STOP_UNCONFIRMED && (snapshot.cancelRequested || isTerminalTurn(snapshot))) return null;
        return current;
      });
      if (snapshot.billing || isTerminalTurn(snapshot)) void dispatch(refreshCurrentBalance());
    },
    [dispatch, rememberSnapshot, signalAccepted, showProtocolError],
  );

  const cancelTurn = useMemo(() => createTurnCanceller({
    getTurn: (turnId) => Object.values(pendingTurnsRef.current).find(turn => turn.turnId === turnId),
    connect: async () => {
      if (!socket || isMaintenancePaused()) throw new Error(CHAT_CONNECTION_LOST);
      await ensureSocketConnected(socket);
    },
    send: (event, envelope) => {
      if (!socket?.connected || isMaintenancePaused()) return Promise.reject(new Error(CHAT_CONNECTION_LOST));
      return emitWithAck(socket as unknown as AckSocket, event, envelope, CHAT_ACK_TIMEOUT_MS)
        .then(raw => { notifyMaintenance(raw); return raw; });
    },
    applySnapshot,
    onBusy: (turnId, busy) => setStoppingTurnIds(current =>
      busy ? [...current, turnId] : current.filter(id => id !== turnId)),
    onUnconfirmed: () => setStreamError(STOP_UNCONFIRMED),
  }), [applySnapshot, socket]);

  const stopResponse = useCallback((chatId: string) => {
    const turn = selectStoppableTurn(pendingTurnsRef.current, chatId);
    if (!turn?.turnId || isMaintenancePaused()) return Promise.resolve(false);
    setStreamError(null);
    return cancelTurn(turn.turnId);
  }, [cancelTurn]);

  const getStopState = (chatId: string | null): "ready" | "stopping" | null => {
    const turn = selectStoppableTurn(pendingTurns, chatId);
    if (!turn?.turnId) return null;
    return turn.cancelRequested || stoppingTurnIds.includes(turn.turnId) ? "stopping" : "ready";
  };

  const flushChunks = useCallback(() => {
    if (chunkFrameRef.current !== null) {
      cancelAnimationFrame(chunkFrameRef.current);
      chunkFrameRef.current = null;
    }
    const queued = chunkQueueRef.current;
    chunkQueueRef.current = [];
    for (const event of queued) dispatch(appendPendingTurnChunk(event));
  }, [dispatch]);

  const queueChunk = useCallback(
    (event: ChatStreamEvent) => {
      chunkQueueRef.current.push(event);
      if (chunkFrameRef.current === null) {
        chunkFrameRef.current = requestAnimationFrame(flushChunks);
      }
    },
    [flushChunks],
  );

  const markStatusUnknown = useCallback(
    (turnId: string, message: string) => {
      const turn = Object.values(pendingTurnsRef.current).find(
        (candidate) => candidate.turnId === turnId,
      );
      if (!turn || isTerminalTurn(turn)) return;
      dispatch(
        markPendingTurnDeliveryUnknown({
          clientMessageId: turn.clientMessageId,
          message,
        }),
      );
      pendingTurnsRef.current = {
        ...pendingTurnsRef.current,
        [turn.clientMessageId]: {
          ...turn,
          status: "delivery_unknown",
          retryable: true,
          errorCode: "DELIVERY_UNKNOWN",
          errorMessage: message,
        },
      };
    },
    [dispatch],
  );

  const requestTurnStatus = useCallback(
    (turnId: string, background = false, retryAttempt = false): Promise<boolean> => {
      const inFlight = statusPromisesRef.current.get(turnId);
      if (inFlight) return inFlight;
      const original = Object.values(pendingTurnsRef.current).find(turn => turn.turnId === turnId);
      if (!socket || !original || isMaintenancePaused()) return Promise.resolve(false);
      const generation = getAuthGeneration();
      const expected = retryAttempt ? { ...original, attempt: original.attempt + 1 } : original;

      const request = (async () => {
        try {
          await ensureSocketConnected(socket);
          if (!isCurrentAuthGeneration(generation) || !socket.connected || isMaintenancePaused()) return false;
          const raw = await emitWithAck<unknown>(
            socket as unknown as AckSocket,
            CHAT_STATUS_EVENT,
            makeChatStatusEnvelope(turnId),
            CHAT_ACK_TIMEOUT_MS,
          );
          if (!isCurrentAuthGeneration(generation)) return false;
          if (notifyMaintenance(raw)) return false;
          const current = pendingTurnsRef.current[original.clientMessageId];
          if (!current || current.turnId !== turnId || current.attempt !== original.attempt) return false;
          const ack = readChatStatusAck(raw);
          if (!ack) throw new Error(INVALID_SERVER_RESPONSE);
          if (!ack.ok) {
            if (background && (!catalogRejection(ack.error.code) ||
                (current.status === "delivery_unknown" && current.errorMessage === ack.error.message))) {
              return false;
            }
            showProtocolError(ack.error);
            markStatusUnknown(turnId, ack.error.message);
            return false;
          }
          if (!matchesPendingTurnEvent(expected, ack.turn) || !reconcileTurnSnapshot(current, ack.turn)) {
            return false;
          }
          applySnapshot(ack.turn);
          return !ack.turn.error || !preserveRejectedDraft(ack.turn.error.code);
        } catch (error) {
          if (background || !isCurrentAuthGeneration(generation)) return false;
          handleLocalError(error);
          markStatusUnknown(turnId, CHAT_DELIVERY_UNKNOWN);
          return false;
        }
      })();
      statusPromisesRef.current.set(turnId, request);
      void request.finally(() => {
        if (statusPromisesRef.current.get(turnId) === request) {
          statusPromisesRef.current.delete(turnId);
        }
      });
      return request;
    },
    [
      applySnapshot,
      handleLocalError,
      markStatusUnknown,
      showProtocolError,
      socket,
    ],
  );

  // Redux correlates server history by clientMessageId and drops completed
  // turns. Never turn a missing ACK, reconnect or page reload into a write.
  const recoverUnconfirmed = useCallback(async (turn: PendingChatTurn) => {
    const { clientMessageId, conversationId } = turn;
    const generation = getAuthGeneration();
    const pending = pendingTurnsRef.current[clientMessageId];
    if (!pending || pending.turnId || isTerminalTurn(pending)) return;
    if (pending.status !== "delivery_unknown") {
      dispatch(markPendingTurnDeliveryUnknown({ clientMessageId, message: CHAT_DELIVERY_UNKNOWN }));
      pendingTurnsRef.current = {
        ...pendingTurnsRef.current,
        [clientMessageId]: {
          ...pending, status: "delivery_unknown", retryable: true,
          errorCode: "DELIVERY_UNKNOWN", errorMessage: CHAT_DELIVERY_UNKNOWN,
        },
      };
    }
    if (!socket?.connected || isMaintenancePaused()) return;
    const fetchable = dispatch((_, getState) => {
      const chat = getState().chat;
      return !chat.messageRequests[conversationId] && chat.chatList.some(item => item.id === conversationId);
    });
    if (!fetchable) return;
    await dispatch(fetchConversationMessages(conversationId));
    if (!isCurrentAuthGeneration(generation)) return;
    const restored = dispatch((_, getState) => selectPendingTurns(getState())[clientMessageId]);
    const current = pendingTurnsRef.current[clientMessageId];
    if (!current || current.turnId || isTerminalTurn(current) || current.attempt !== turn.attempt) return;
    if (!restored) {
      const next = { ...pendingTurnsRef.current };
      delete next[clientMessageId];
      pendingTurnsRef.current = next;
      sequenceRef.current.delete(clientMessageId);
      setStreamError(error => error === CHAT_DELIVERY_UNKNOWN ? null : error);
    } else if (restored.turnId && !isTerminalTurn(restored)) {
      pendingTurnsRef.current = { ...pendingTurnsRef.current, [clientMessageId]: restored };
      await requestTurnStatus(restored.turnId, true);
    }
  }, [dispatch, requestTurnStatus, socket]);

  const deliverPendingTurn = useCallback(
    (turn: PendingChatTurn): Promise<boolean> => {
      const { clientMessageId } = turn;
      const inFlight = deliveryPromisesRef.current.get(clientMessageId);
      if (inFlight) return inFlight;
      if (turn.turnId) return requestTurnStatus(turn.turnId);

      const generation = getAuthGeneration();
      const epoch = maintenanceEpoch();
      const current = () => isCurrentAuthGeneration(generation)
        ? pendingTurnsRef.current[clientMessageId] : undefined;
      const delivery = (async () => {
        const waiter = createAcceptanceWaiter(clientMessageId);
        const finishWork = trackMaintenanceWork();
        try {
          if (!socket) throw new Error(CHAT_CONNECTION_LOST);
          const result = await sendTurnWithRecovery({
            turn, current, socket: socket as unknown as AckSocket,
            connect: () => ensureSocketConnected(socket),
            canWrite: () => mayWrite(epoch),
            isMaintenanceAck: notifyMaintenance,
            accepted: waiter.promise, applyLateSnapshot: applySnapshot,
          });
          if (!isCurrentAuthGeneration(generation)) return false;
          if (result.kind === "event") {
            // chat:error may arrive before the ACK. Never clear a rejected draft.
            return !result.error || !preserveRejectedDraft(result.error.code);
          }
          const pending = current();
          if (!pending) return false;
          if (result.kind === "snapshot") {
            if (!matchesPendingTurnEvent(pending, result.turn)) return false;
            applySnapshot(result.turn);
            return !result.turn.error || !preserveRejectedDraft(result.turn.error.code);
          }
          // A stream or history refresh may have confirmed the turn during delivery.
          if (pending.turnId) return requestTurnStatus(pending.turnId);
          if (result.kind === "stale") return false;
          // For a paused manual retry the original send may already have
          // succeeded. Keep the unconfirmed identity until history confirms it.
          if (result.kind === "rejected" || (result.kind === "paused" && turn.status !== "delivery_unknown")) {
            dispatch(rejectPendingTurn({ clientMessageId }));
            const next = { ...pendingTurnsRef.current };
            delete next[clientMessageId];
            pendingTurnsRef.current = next;
            sequenceRef.current.delete(clientMessageId);
            if (result.kind === "paused") return false;
            if (result.error.code === "IDEMPOTENCY_CONFLICT") {
              // No turnId was returned. Check the server history without sending a new turn.
              void dispatch(fetchConversationMessages(turn.conversationId));
            }
            showProtocolError(result.error, true);
            return false;
          }
        } catch {
          // A transport timeout does not prove that the request was rejected.
        } finally {
          waiter.cleanup();
          finishWork();
        }
        const pending = current();
        if (!pending || isTerminalTurn(pending)) return false;
        if (pending.turnId) return requestTurnStatus(pending.turnId);
        setStreamError(CHAT_DELIVERY_UNKNOWN);
        void recoverUnconfirmed(pending);
        return false;
      })();
      deliveryPromisesRef.current.set(clientMessageId, delivery);
      void delivery.finally(() => {
        if (deliveryPromisesRef.current.get(clientMessageId) === delivery) {
          deliveryPromisesRef.current.delete(clientMessageId);
        }
      });
      return delivery;
    },
    [applySnapshot, createAcceptanceWaiter, dispatch, recoverUnconfirmed, requestTurnStatus, showProtocolError, socket],
  );

  // Tools may start after a text preamble. Poll active snapshots, never resend requests.
  useEffect(() => {
    const timer = setInterval(() => {
      if (!socket?.connected || document.visibilityState === "hidden") return;
      for (const turn of Object.values(pendingTurnsRef.current)) {
        if (turn.turnId && !isTerminalTurn(turn)) void requestTurnStatus(turn.turnId, true);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [socket, requestTurnStatus]);

  const recoverPendingTurns = useCallback(async () => {
    const generation = getAuthGeneration();
    for (const id of Object.keys(pendingTurnsRef.current)) {
      if (!isCurrentAuthGeneration(generation) || isMaintenancePaused()) return;
      const turn = pendingTurnsRef.current[id];
      if (!turn || recoveryInFlightRef.current.has(id)) continue;
      const recovery = selectPendingTurnRecovery(turn, deliveryPromisesRef.current.has(id));
      if (!recovery) continue;
      recoveryInFlightRef.current.add(id);
      try {
        if (recovery.kind === "status") await requestTurnStatus(recovery.turnId);
        else await recoverUnconfirmed(recovery.turn);
      } finally {
        recoveryInFlightRef.current.delete(id);
      }
    }
  }, [recoverUnconfirmed, requestTurnStatus]);

  useEffect(() => {
    if (socket?.connected && chatListStatus === "loaded") void recoverPendingTurns();
  }, [chatListStatus, recoverPendingTurns, socket]);

  useEffect(() => subscribeMaintenance(() => {
    if (socket?.connected && !isMaintenancePaused()) void recoverPendingTurns();
  }), [recoverPendingTurns, socket]);

  useEffect(() => {
    if (!socket) return;

    const onStream = (raw: unknown) => {
      const event = readChatStreamEvent(raw);
      if (!event) return;
      const turn = pendingTurnsRef.current[event.clientMessageId];
      if (!turn || isTerminalTurn(turn) || !matchesPendingTurnEvent(turn, event)) return;

      signalAccepted(event.clientMessageId);
      const currentSequence = sequenceRef.current.get(event.clientMessageId) ?? {
        attempt: turn.attempt,
        lastSeq: turn.lastAppliedSeq,
      };
      const sequenceDecision = classifyStreamSequence(currentSequence, {
        attempt: event.attempt,
        seq: event.payload.seq,
      });
      if (sequenceDecision === "stale" || sequenceDecision === "duplicate") {
        return;
      }
      if (sequenceDecision === "gap") {
        // A missing first chunk still proves the server accepted this exact turn.
        flushChunks();
        pendingTurnsRef.current = {
          ...pendingTurnsRef.current,
          [event.clientMessageId]: { ...turn, turnId: event.turnId, status: "syncing" },
        };
        dispatch(appendPendingTurnChunk(event));
        void requestTurnStatus(event.turnId);
        return;
      }
      sequenceRef.current.set(event.clientMessageId, {
        attempt: event.attempt,
        lastSeq: event.payload.seq,
      });
      pendingTurnsRef.current = {
        ...pendingTurnsRef.current,
        [event.clientMessageId]: {
          ...turn,
          turnId: event.turnId,
          status: "processing",
          lastAppliedSeq: event.payload.seq,
          partialContent: turn.partialContent + event.payload.chunk,
        },
      };
      queueChunk(event);
    };

    const onEnd = (raw: unknown) => {
      const event: ChatEndEvent | null = readChatEndEvent(raw);
      if (!event) return;
      const turn = pendingTurnsRef.current[event.clientMessageId];
      if (!turn || !matchesPendingTurnEvent(turn, event)) return;
      signalAccepted(event.clientMessageId);
      flushChunks();
      dispatch(completePendingTurn(event));
      void dispatch(refreshCurrentBalance());
      const next = { ...pendingTurnsRef.current };
      delete next[event.clientMessageId];
      pendingTurnsRef.current = next;
      sequenceRef.current.delete(event.clientMessageId);
      setStreamError(null);
    };

    const onError = (raw: unknown) => {
      const event: ChatErrorEvent | null = readChatErrorEvent(raw);
      if (!event) return;
      const turn = pendingTurnsRef.current[event.clientMessageId];
      if (!turn || !matchesPendingTurnEvent(turn, event)) return;
      signalAccepted(event.clientMessageId, event.payload.error);
      flushChunks();
      dispatch(failPendingTurn(event));
      void dispatch(refreshCurrentBalance());
      if (isBalanceError(event.payload.error) || preserveRejectedDraft(event.payload.error.code)) {
        showProtocolError(event.payload.error);
      }
      pendingTurnsRef.current = {
        ...pendingTurnsRef.current,
        [event.clientMessageId]: {
          ...turn,
          turnId: event.turnId,
          status: "failed",
          retryable: event.payload.error.retryable,
          errorCode: event.payload.error.code,
          errorMessage: event.payload.error.message,
        },
      };
    };

    const onDisconnect = () => {
      dispatch(markPendingTurnsSyncing());
      const next = { ...pendingTurnsRef.current };
      for (const [clientMessageId, turn] of Object.entries(next)) {
        if (isActiveChatTurn(turn)) {
          next[clientMessageId] = { ...turn, status: "syncing" };
        }
      }
      pendingTurnsRef.current = next;
    };

    const onConnect = () => {
      void recoverPendingTurns();
    };

    socket.on(ChatServerEvent.Stream, onStream);
    socket.on(ChatServerEvent.End, onEnd);
    socket.on(ChatServerEvent.Error, onError);
    socket.on("disconnect", onDisconnect);
    socket.on("connect", onConnect);

    if (socket.connected) void recoverPendingTurns();

    return () => {
      flushChunks();
      socket.off(ChatServerEvent.Stream, onStream);
      socket.off(ChatServerEvent.End, onEnd);
      socket.off(ChatServerEvent.Error, onError);
      socket.off("disconnect", onDisconnect);
      socket.off("connect", onConnect);
    };
  }, [
    dispatch,
    flushChunks,
    queueChunk,
    recoverPendingTurns,
    requestTurnStatus,
    signalAccepted,
    showProtocolError,
    socket,
  ]);

  const sendMessage = useCallback(
    async (args: SendChatMessageArgs) => {
      const generation = getAuthGeneration();
      if (accountGeneration !== getAccountGeneration() || !isCurrentAuthGeneration(generation)) return false;
      if (isMaintenancePaused()) return false;
      const epoch = maintenanceEpoch();
      const { imageUrls, imageFiles, restoredPreparation, continueReadingId, libraryFiles = [] } = args;
      if (cancellingPreparation.current || (restoredPreparation && restoredPreparation.owner !== userId)) return false;
      // Resolve the entire saved request together. A legacy checkpoint has no effort, even
      // if the composer now has an active selection.
      const { conversationId, modelId, reasoningEffort, text } = restoredPreparation ?? args;
      const selection = { modelId, ...(reasoningEffort !== undefined && { reasoningEffort }) };
      const replayId = restoredPreparation?.clientMessageId ?? continueReadingId;
      const localFileFingerprints = restoredPreparation
        ? restoredPreparation.files.map(f => `saved:${f.fileId}`)
        : [...fingerprintLocalFiles(imageFiles), ...libraryFiles.map(f => `saved:${f.fileId}`)];
      const existingDelivery = Object.values(pendingTurnsRef.current).find(
        (turn) =>
          turn.status === "delivery_unknown" &&
          (replayId
            ? turn.conversationId === conversationId && turn.clientMessageId === replayId
            : isSamePendingRequest(turn, {
                conversationId, ...selection, message: text, localFileFingerprints,
              })),
      );
      if (existingDelivery) {
        if (existingDelivery.turnId) return requestTurnStatus(existingDelivery.turnId);
        dispatch(
          restartPendingTurnDelivery({
            clientMessageId: existingDelivery.clientMessageId,
          }),
        );
        pendingTurnsRef.current = {
          ...pendingTurnsRef.current,
          [existingDelivery.clientMessageId]: {
            ...existingDelivery,
            status: "awaiting_ack",
            errorCode: undefined,
            errorMessage: undefined,
            retryable: false,
          },
        };
        return deliverPendingTurn(existingDelivery);
      }

      if ((replayId && pendingTurnsRef.current[replayId]) ||
          Object.values(pendingTurnsRef.current).some(isBlockingTurn)) {
        setStreamError(TURN_ALREADY_RUNNING);
        return false;
      }

      if (preparationAbortRef.current && !preparationAbortRef.current.signal.aborted) return false;
      const clientMessageId = replayId ?? createClientMessageId();
      const controller = new AbortController();
      preparationAbortRef.current = controller;
      // In-flight uploads may finish. Do not start the next upload, OCR job
      // or generation if this send crossed even a short maintenance window.
      const beforeWrite = () => {
        if (!mayWrite(epoch)) controller.abort();
        controller.signal.throwIfAborted();
      };
      const upload = (file: File) => {
        beforeWrite();
        return api.uploadFile(file, controller.signal).then(response => response.file);
      };
      const prepare = (id: string, model: string) => {
        beforeWrite();
        return api.prepareFile(id, model, controller.signal);
      };
      setStreamError(null);
      setWarningState({owner: userId, names: []});
      let preparing = true;
      setPreparingFiles(true);
      const finishPreparation = trackMaintenanceWork();
      try {
        let limits: FileLimits | null = null;
        if (imageFiles.length || libraryFiles.length || restoredPreparation) {
          // Revalidate the selected model immediately before upload, including retries.
          limits = await loadFileLimits(modelId, controller.signal);
          const invalid = validateServerFiles(restoredPreparation ? restoredPreparation.files.map(f => ({name: f.originalName, size: f.size})) : [...imageFiles,...libraryFiles.map(libraryInput)], limits);
          if (invalid) throw new Error(invalid);
        }
        const useBackground = usesBackgroundOcr(limits);
        let files;
        if (useBackground || restoredPreparation || libraryFiles.length) {
          files = restoredPreparation?.files ?? await preparationRef.current.uploadAll(imageFiles,
            upload, controller.signal, setFileProgress);
          if (!restoredPreparation) {
            for (const selected of libraryFiles) {
              const latest = await getLibraryFile(selected.fileId, controller.signal);
              if (latest.status !== 'ready' || (latest.expiresAt && Date.parse(latest.expiresAt) <= Date.now())) throw new Error(`${latest.originalName}: this file is no longer available. Remove it from your message.`);
              if (!files.some(f => f.fileId === latest.fileId)) files.push(asUploadedFile(latest));
            }
          }
          const invalidSelection = validateServerFiles(files.map(f => ({name:f.originalName,size:f.size})), limits);
          if (invalidSelection) throw new Error(invalidSelection);
          if (userId && files.length) {
            const checkpoint = {clientMessageId, owner: userId, conversationId, ...selection, text, files, createdAt: restoredPreparation?.createdAt ?? Date.now()};
            try { sessionStorage.setItem(preparationDraftKey(userId), encodePreparationDraft(checkpoint)); }
            catch { setStreamError('Your browser could not save recovery information. Keep this tab open until preparation finishes.'); }
          }
          for (const [index, file] of files.entries()) {
            controller.signal.throwIfAborted();
            const isZip = /\.zip$/i.test(file.originalName);
            const isOcr = file.mimetype === 'application/pdf' || ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype);
            if (!file.fileId || (!isZip && !isOcr)) continue;
            const progress = (phase: PreparationProgress['phase'], pages?: PreparationProgress['pages']) => setFileProgress({phase, pages, name: file.originalName, index: index + 1, total: files.length});
            progress(isZip ? 'unpacking' : 'recognizing');
            activePreparationId.current = useBackground && isOcr && !LIBRARY_ENABLED ? file.fileId : null;
            const id = file.fileId;
            const result = useBackground && isOcr
              ? await prepareInBackground({
                get: () => getPreparation(id, modelId, controller.signal),
                start: retry => { beforeWrite(); return startPreparation(id, modelId, retry, controller.signal); },
                progress, signal: controller.signal,
              })
              : await prepare(id, modelId);
            controller.signal.throwIfAborted();
            activePreparationId.current = null;
            if (result.status === 'ready' && result.uncertain) setWarningState(current => ({owner: userId, names: [...current.names, file.originalName]}));
          }
        } else files = await preparationRef.current.run(imageFiles, modelId, {
          upload,
          prepare,
          progress: setFileProgress,
          warning: (name) => setWarningState(current => ({owner: userId, names: [...current.names, name]})),
          signal: controller.signal,
        });
        beforeWrite();
        setFileProgress(null);
        if (!isCurrentAuthGeneration(generation)) return false;
        preparing = false;
        setPreparingFiles(false);
        const turn: PendingChatTurn = {
          clientMessageId,
          turnId: null,
          conversationId,
          ...selection,
          message: text,
          files,
          localFileFingerprints,
          status: "awaiting_ack",
          attempt: 1,
          lastAppliedSeq: 0,
          partialContent: "",
          retryable: false,
          createdAt: new Date().toISOString(),
        };
        pendingTurnsRef.current = {
          ...pendingTurnsRef.current,
          [clientMessageId]: turn,
        };
        sequenceRef.current.set(clientMessageId, { attempt: 1, lastSeq: 0 });
        dispatch(registerPendingTurn({ turn, images: imageUrls }));
        if (userId) { try { sessionStorage.removeItem(preparationDraftKey(userId)); } catch { /* storage can be disabled */ } }
        setRecoveredState(null);
        const accepted = await deliverPendingTurn(turn);
        if (!accepted && restoredPreparation && isCurrentAuthGeneration(generation) &&
            !pendingTurnsRef.current[clientMessageId]) {
          // The saved checkpoint can be the only copy of the draft after a reload.
          setRecoveredState(restoredPreparation);
          try {
            sessionStorage.setItem(preparationDraftKey(restoredPreparation.owner),
              encodePreparationDraft(restoredPreparation));
          } catch { /* Keep the in-memory draft if storage is disabled. */ }
        }
        return accepted;
      } catch (error) {
        if (!controller.signal.aborted) {
          if (preparing) {
            if (cannotResumePreparation(error)) {
              if (userId) { try { sessionStorage.removeItem(preparationDraftKey(userId)); } catch { /* storage unavailable */ } }
              setRecoveredState(null);
            }
            setStreamError(preparationErrorMessage(error));
          }
          else handleLocalError(error);
        }
        return false;
      } finally {
        finishPreparation();
        if (preparationAbortRef.current === controller) {
          preparationAbortRef.current = null;
          setPreparingFiles(false);
          activePreparationId.current = null;
          setFileProgress(null);
        }
      }
    },
    [accountGeneration, deliverPendingTurn, dispatch, handleLocalError, requestTurnStatus, userId],
  );

  const stopPreparation = useCallback(async () => {
    if (cancellingPreparation.current) return;
    cancellingPreparation.current = true;
    const id = activePreparationId.current;
    preparationAbortRef.current?.abort();
    if (id) {
      try { await cancelPreparation(id); setStreamError('Sending stopped and recognition cancellation requested. Your draft and uploaded files are kept.'); }
      catch { setStreamError('Stopped waiting, but server cancellation could not be confirmed. The saved job may still finish; send again to check it.'); }
    } else setStreamError('Sending stopped. Your draft is kept.');
    cancellingPreparation.current = false;
  }, []);
  const discardPreparation = useCallback(() => {
    if (userId) { try { sessionStorage.removeItem(preparationDraftKey(userId)); } catch { /* storage can be disabled */ } }
    setRecoveredState(null);
  }, [userId]);
  const resumePreparation = useCallback(async () => {
    if (!recoveredPreparation) return false;
    return sendMessage({
      conversationId: recoveredPreparation.conversationId,
      modelId: recoveredPreparation.modelId,
      reasoningEffort: recoveredPreparation.reasoningEffort,
      text: recoveredPreparation.text,
      imageUrls: [],
      imageFiles: [],
      restoredPreparation: recoveredPreparation,
    });
  }, [recoveredPreparation, sendMessage]);

  const retryLastMessage = useCallback(
    async (chatId: string) => {
      if (isMaintenancePaused()) return false;
      const epoch = maintenanceEpoch();
      const turn = [...Object.values(pendingTurnsRef.current)]
        .reverse()
        .find(
          (candidate) =>
            candidate.conversationId === chatId &&
            (candidate.status === "failed" ||
              candidate.status === "delivery_unknown"),
        );
      if (!turn) return false;

      const retryAction = selectPendingTurnRetryAction(turn);
      if (retryAction === "resend") {
        dispatch(
          restartPendingTurnDelivery({ clientMessageId: turn.clientMessageId }),
        );
        return deliverPendingTurn(turn);
      }
      if (retryAction === "status" && turn.turnId) {
        return requestTurnStatus(turn.turnId);
      }
      if (retryAction !== "generation-retry" || !turn.turnId) return false;
      if (generationRetryInFlightRef.current.has(turn.clientMessageId)) {
        return false;
      }
      if (!socket) {
        setStreamError(CHAT_CONNECTION_LOST);
        return false;
      }

      const generation = getAuthGeneration();
      const finishRetry = trackMaintenanceWork();
      try {
        generationRetryInFlightRef.current.add(turn.clientMessageId);
        setRetryingGeneration(true);
        await ensureSocketConnected(socket);
        if (!isCurrentAuthGeneration(generation) || !socket.connected || !mayWrite(epoch)) return false;
        const raw = await emitWithAck<unknown>(
          socket as unknown as AckSocket,
          CHAT_RETRY_EVENT,
          makeChatRetryEnvelope(turn.turnId),
          CHAT_ACK_TIMEOUT_MS,
        );
        if (!isCurrentAuthGeneration(generation)) return false;
        if (notifyMaintenance(raw)) return false;
        const ack = readChatRetryAck(raw);
        if (!ack) throw new Error(INVALID_SERVER_RESPONSE);
        if (!ack.ok) {
          showProtocolError(ack.error);
          return false;
        }
        const current = pendingTurnsRef.current[turn.clientMessageId];
        if (!matchesPendingTurnEvent({ ...turn, attempt: turn.attempt + 1 }, ack.turn) ||
            !reconcileTurnSnapshot(current, ack.turn)) throw new Error(INVALID_SERVER_RESPONSE);
        setStreamError(null);
        applySnapshot(ack.turn);
        return !ack.turn.error || !preserveRejectedDraft(ack.turn.error.code);
      } catch (error) {
        if (!isCurrentAuthGeneration(generation)) return false;
        // A lost retry ACK can only be resolved using status, never another generation.
        if (await requestTurnStatus(turn.turnId, false, true)) return true;
        handleLocalError(error);
        return false;
      } finally {
        finishRetry();
        generationRetryInFlightRef.current.delete(turn.clientMessageId);
        setRetryingGeneration(generationRetryInFlightRef.current.size > 0);
      }
    },
    [
      applySnapshot,
      deliverPendingTurn,
      dispatch,
      handleLocalError,
      requestTurnStatus,
      showProtocolError,
      socket,
    ],
  );

  const cancelLastPendingMessage = useCallback(
    (chatId: string) => {
      const turn = [...Object.values(pendingTurnsRef.current)]
        .reverse()
        .find(
          (candidate) =>
            candidate.conversationId === chatId &&
            candidate.status === "delivery_unknown" && !candidate.turnId,
        );
      if (!turn) return;
      dispatch(rejectPendingTurn({ clientMessageId: turn.clientMessageId }));
      const next = { ...pendingTurnsRef.current };
      delete next[turn.clientMessageId];
      pendingTurnsRef.current = next;
      sequenceRef.current.delete(turn.clientMessageId);
      setStreamError(null);
    },
    [dispatch],
  );

  return {
    streamBusy: preparingFiles || retryingGeneration || Object.values(pendingTurns).some(isBlockingTurn),
    ensureConnectionReady,
    sendMessage,
    retryLastMessage,
    cancelLastPendingMessage,
    stopResponse,
    getStopState,
    balanceNotice,
    dismissBalanceNotice,
    fileProgress,
    recoveredPreparation, resumePreparation, discardPreparation, stopPreparation,
    fileWarnings,
    dismissFileWarnings,
    streamError,
    clearStreamError,
  };
}
