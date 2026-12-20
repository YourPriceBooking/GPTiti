import type { PendingChatTurn } from "../../types/types";
import {
  emitWithAck, matchesPendingTurnEvent, runTransportRetries, type AckSocket,
} from "./chatDelivery";
import {
  CHAT_ACK_TIMEOUT_MS, CHAT_SEND_EVENT, makeChatSendEnvelope, readChatSendAck,
  type ChatProtocolError, type ChatTurnSnapshot,
} from "./chatProtocol";

type SendResult =
  | { kind: "snapshot"; turn: ChatTurnSnapshot }
  | { kind: "rejected"; error: ChatProtocolError }
  | { kind: "event"; error?: ChatProtocolError }
  | { kind: "stale" | "unknown" };

type DeliveryOptions = {
  turn: PendingChatTurn;
  socket: AckSocket;
  connect: () => Promise<void>;
  current: () => PendingChatTurn | undefined;
  accepted: Promise<ChatProtocolError | undefined>;
  applyLateSnapshot: (turn: ChatTurnSnapshot) => void;
  wait?: (delayMs: number) => Promise<void>;
};

// Keep a single envelope and acceptance listener for the entire retry window.
// A streamed event can confirm delivery even during reconnect or retry backoff.
export async function sendTurnWithRecovery({
  turn, socket, connect, current, accepted, applyLateSnapshot, wait,
}: DeliveryOptions): Promise<SendResult> {
  const envelope = makeChatSendEnvelope({
    clientMessageId: turn.clientMessageId,
    conversationId: turn.conversationId,
    modelId: turn.modelId,
    reasoningEffort: turn.reasoningEffort,
    message: turn.message,
    ...(turn.files.length > 0 && { files: turn.files }),
  });
  let confirmed = false;
  const canSend = () => {
    const pending = current();
    return !confirmed && pending && !pending.turnId &&
      pending.conversationId === turn.conversationId &&
      pending.clientMessageId === turn.clientMessageId && pending.attempt === turn.attempt &&
      pending.status !== "failed" && pending.status !== "completed";
  };
  const response = runTransportRetries<SendResult>({
    wait,
    attempt: async () => {
      if (!canSend()) return { kind: "stale" };
      await connect();
      if (!canSend()) return { kind: "stale" };
      const raw = await emitWithAck(socket, CHAT_SEND_EVENT, envelope, CHAT_ACK_TIMEOUT_MS);
      const ack = readChatSendAck(raw);
      // Only transport failures are retried. Never infer a different request from an error.
      if (!ack) return { kind: "unknown" };
      if (!ack.ok) return { kind: "rejected", error: ack.error };
      const pending = current();
      if (!pending || !matchesPendingTurnEvent(turn, ack.turn) ||
          !matchesPendingTurnEvent(pending, ack.turn)) return { kind: "unknown" };
      if (confirmed) applyLateSnapshot(ack.turn);
      return { kind: "snapshot", turn: ack.turn };
    },
  });
  return Promise.race([
    response,
    accepted.then(error => {
      confirmed = true;
      return { kind: "event" as const, error };
    }),
  ]);
}

export function catalogRejection(code: string) {
  return code === "MODEL_SWITCH_DISABLED" || code === "UNSUPPORTED_REASONING_EFFORT" ||
    code === "MODEL_NOT_AVAILABLE";
}

export function preserveRejectedDraft(code: string) {
  return catalogRejection(code) || code === "IDEMPOTENCY_CONFLICT" || code === "INVALID_ENVELOPE";
}

export function rejectionMessage(error: ChatProtocolError, locale: string) {
  const uk = locale.toLowerCase().startsWith("uk");
  switch (error.code) {
    case "MODEL_SWITCH_DISABLED":
      return uk ? "Перемикання тимчасово недоступне. Перевірте модель перед надсиланням."
        : "Switching is temporarily unavailable. Check the model before sending.";
    case "UNSUPPORTED_REASONING_EFFORT":
      return uk ? "Цей рівень міркування недоступний. Виберіть доступний рівень."
        : "This reasoning level is unavailable. Choose a supported level.";
    case "MODEL_NOT_AVAILABLE":
      return uk ? "Ця модель недоступна. Виберіть іншу або оновіть каталог."
        : "This model is unavailable. Choose another model or refresh the catalog.";
    case "IDEMPOTENCY_CONFLICT":
      return uk ? "Цей запит відрізняється від збереженого. Перевірте історію чату перед надсиланням."
        : "This request differs from the saved one. Check your chat history before sending again.";
    case "INVALID_ENVELOPE":
      return uk ? "Сервер не підтримує цей формат запиту. Перевірте сумісність версій. Чернетку збережено."
        : "The server rejected this request format. Check version compatibility. Your draft is kept.";
    default:
      return error.message;
  }
}
