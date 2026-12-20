import { readComputation, readComputationStatus } from "../computation/status";
import { readWebSources, readWebStatus } from "../web/sources";
import { OCR_ERROR_CODES } from "../files/preparation";
import { readFiles, readFileResult } from "../files/types";
import { readReasoningEffort, type ReasoningEffort } from "./reasoning";
import type { UploadedFile } from "@/types/api.types";

export const CHAT_PROTOCOL_VERSION = 2 as const;
export const CHAT_ACK_TIMEOUT_MS = 8_000;

export const CHAT_SEND_EVENT = "chat:send" as const;
export const CHAT_STATUS_EVENT = "chat:status" as const;
export const CHAT_CANCEL_EVENT = "chat:cancel" as const;
export const CHAT_RETRY_EVENT = "chat:retry" as const;

export const ChatServerEvent = {
  Stream: "chat:stream",
  End: "chat:end",
  Error: "chat:error",
} as const;

export type ChatServerEvent =
  (typeof ChatServerEvent)[keyof typeof ChatServerEvent];

export type ChatTurnStatus = "queued" | "processing" | "completed" | "failed";

export const CHAT_ERROR_CODES = [
  ...OCR_ERROR_CODES,
  "WEB_TOO_MANY_URLS",
  "WEB_INVALID_URL",
  "WEB_BLOCKED_ADDRESS",
  "WEB_INPUT_DISABLED",
  "WEB_CONTEXT_TOO_LARGE",
  "WEB_CONFIGURATION_ERROR",
  "WEB_INVALID_TOOL_RESULT",
  "WEB_TIMEOUT",
  "WEB_REDIRECT_LIMIT",
  "WEB_UNAVAILABLE",
  "WEB_ACCESS_DENIED",
  "WEB_UNSUPPORTED_TYPE",
  "WEB_UNSUPPORTED_ENCODING",
  "WEB_PAGE_TOO_LARGE",
  "WEB_JAVASCRIPT_REQUIRED",
  "WEB_NO_READABLE_TEXT",

  "TEXT_ATTACHMENT_TOO_LARGE",
  "TEXT_ATTACHMENTS_CONTEXT_TOO_LARGE",
  "TEXT_INPUT_DISABLED",
  "INVALID_UTF8",
  "INVALID_TEXT",
  "DOCUMENT_PROCESSING_NOT_ENABLED",
  "PDF_INPUT_DISABLED",
  "PDF_ATTACHMENT_TOO_LARGE",
  "PDF_PAGE_LIMIT",
  "PDF_EXTRACTED_TEXT_TOO_LARGE",
  "PDF_OCR_REQUIRED",
  "PDF_PASSWORD_PROTECTED",
  "INVALID_PDF_DOCUMENT",
  "PDF_PROCESSING_TIMEOUT",
  "PDF_PROCESSING_BUSY",
  "PDF_CELL_TEXT_SYNTAX",
  "PDF_CELL_SOURCE",
  "PDF_CELL_NEW_FILENAME_REQUIRED",
  "OFFICE_INPUT_DISABLED",
  "OFFICE_ATTACHMENT_TOO_LARGE",
  "OFFICE_EXTRACTED_TEXT_TOO_LARGE",
  "OFFICE_DOCUMENT_LIMIT",
  "OFFICE_DOCUMENT_UNSUPPORTED",
  "INVALID_OFFICE_DOCUMENT",
  "OFFICE_DOCUMENT_EMPTY",
  "OFFICE_PROCESSING_TIMEOUT",
  "OFFICE_PROCESSING_BUSY",
  "XLSX_FORMULA_LOCALE_UNSUPPORTED",
  "XLSX_FORMULA_SCOPE_REQUIRED",
  "INVALID_ATTACHMENTS",
  "ATTACHMENTS_TOO_LARGE",
  "FILE_ID_REQUIRED",
  "FILE_NOT_FOUND",
  "FILE_UNAVAILABLE",

  "INVALID_ENVELOPE",
  "INVALID_CLIENT_MESSAGE_ID",
  "INVALID_CONVERSATION_ID",
  "CONVERSATION_NOT_FOUND",
  "MODEL_NOT_AVAILABLE",
  "MODEL_SWITCH_DISABLED",
  "UNSUPPORTED_REASONING_EFFORT",
  "INSUFFICIENT_BALANCE",
  "BALANCE_LIMIT_EXCEEDED",
  "IDEMPOTENCY_CONFLICT",
  "TURN_NOT_FOUND",
  "TURN_NOT_RETRYABLE",
  "TURN_ALREADY_PROCESSING",
  "PROVIDER_UNAVAILABLE",
  "PROCESS_INTERRUPTED",
  "USER_CANCELLED",
  "INTERNAL_ERROR",
] as const;

export type ChatProtocolErrorCode = (typeof CHAT_ERROR_CODES)[number];

export type ChatProtocolError = {
  // Server deployments may introduce codes before the client is updated.
  code: string;
  message: string;
  retryable: boolean;
  details?: { balance?: number; availableTokens?: number; estimatedTokens?: number };
};

export type AssistantMessageDTO = {
  attachments?: import("../files/types").ManagedFile[];
  computation?: import("../computation/status").Computation | null;
  webSources?: import("../web/sources").WebSource[];
  fileResult?: import("../files/types").FileResult | null;
  id: string;
  role: "assistant";
  content: string;
  modelId: string;
  reasoningEffort?: ReasoningEffort;
  tokens: number;
  turnId: string;
  createdAt: string;
  updatedAt: string;
};

export type BillingDTO = {
  appTokensSpent: number;
  totalTokens: number;
  balance: number;
};

export type ChatTurnSnapshot = {
  turnId: string;
  clientMessageId: string;
  conversationId: string;
  modelId?: string;
  reasoningEffort?: ReasoningEffort;
  status: ChatTurnStatus;
  attempt: number;
  lastSeq: number;
  cancelRequested?: boolean;
  computationStatus?: import("../computation/status").ComputationStatus | null;
  webStatus?: import("../web/sources").WebStatus | null;
  partialContent: string;
  assistantMessage: AssistantMessageDTO | null;
  billing: BillingDTO | null;
  error: ChatProtocolError | null;
  createdAt: string;
  updatedAt: string;
};

type ClientEnvelope<TEvent extends string, TPayload> = {
  protocolVersion: typeof CHAT_PROTOCOL_VERSION;
  event: TEvent;
  type: "request";
  payload: TPayload;
};

type ServerEnvelope<TEvent extends string, TType extends string, TPayload> = {
  protocolVersion: typeof CHAT_PROTOCOL_VERSION;
  event: TEvent;
  type: TType;
  turnId: string;
  clientMessageId: string;
  conversationId: string;
  attempt: number;
  payload: TPayload;
};

export type ChatSendPayload = {
  clientMessageId: string;
  conversationId: string;
  modelId: string;
  reasoningEffort?: ReasoningEffort;
  message: string;
  files?: UploadedFile[];
};

export type ChatSendEnvelope = ClientEnvelope<
  typeof CHAT_SEND_EVENT,
  ChatSendPayload
>;

export type ChatStatusEnvelope = ClientEnvelope<
  typeof CHAT_STATUS_EVENT,
  { turnId: string }
>;

export type ChatCancelEnvelope = ClientEnvelope<typeof CHAT_CANCEL_EVENT, { turnId: string }>;

export type ChatRetryEnvelope = ClientEnvelope<
  typeof CHAT_RETRY_EVENT,
  { turnId: string }
>;

export type ChatSendAck =
  | {
      ok: true;
      protocolVersion: typeof CHAT_PROTOCOL_VERSION;
      disposition: "accepted" | "duplicate";
      turn: ChatTurnSnapshot;
    }
  | {
      ok: false;
      protocolVersion: typeof CHAT_PROTOCOL_VERSION;
      error: ChatProtocolError;
    };

export type ChatStatusAck =
  | {
      ok: true;
      protocolVersion: typeof CHAT_PROTOCOL_VERSION;
      turn: ChatTurnSnapshot;
    }
  | {
      ok: false;
      protocolVersion: typeof CHAT_PROTOCOL_VERSION;
      error: ChatProtocolError;
    };

export type ChatRetryAck = ChatStatusAck;
export type ChatCancelAck = ChatStatusAck;

export type ChatStreamEvent = ServerEnvelope<
  (typeof ChatServerEvent)["Stream"],
  "delta",
  { seq: number; chunk: string }
>;

export type ChatEndEvent = ServerEnvelope<
  (typeof ChatServerEvent)["End"],
  "completed",
  { assistantMessage: AssistantMessageDTO; billing: BillingDTO }
>;

export type ChatErrorEvent = ServerEnvelope<
  (typeof ChatServerEvent)["Error"],
  "failed",
  { error: ChatProtocolError }
>;

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TURN_STATUSES = new Set<string>([
  "queued",
  "processing",
  "completed",
  "failed",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const readString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

const readNonEmptyString = (value: unknown): string | null => {
  const text = readString(value);
  return text !== null && text.trim().length > 0 ? text : null;
};

const readFiniteNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const readNonNegativeInteger = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;

const readPositiveInteger = (value: unknown): number | null => {
  const integer = readNonNegativeInteger(value);
  return integer !== null && integer > 0 ? integer : null;
};

const readUuid = (value: unknown): string | null => {
  const text = readNonEmptyString(value);
  return text && UUID_V4_RE.test(text) ? text : null;
};

const ERROR_CODES = new Set<string>(CHAT_ERROR_CODES);
export const UNKNOWN_SERVER_ERROR_MESSAGE =
  "The request could not be completed. Please try again or contact support.";

const readProtocolError = (value: unknown): ChatProtocolError | null => {
  if (!isRecord(value)) return null;
  const code = readNonEmptyString(value.code);
  const message = readNonEmptyString(value.message);
  // Validate the envelope, not a closed list of server error codes.
  if (!code || !/^[A-Z][A-Z0-9_]{0,127}$/.test(code) || !message) return null;
  if (typeof value.retryable !== "boolean") return null;
  const details: NonNullable<ChatProtocolError["details"]> = {};
  if (isRecord(value.details)) {
    for (const key of ["balance", "availableTokens", "estimatedTokens"] as const) {
      const amount = readFiniteNumber(value.details[key]);
      if (amount !== null && (key !== "estimatedTokens" || amount >= 0)) {
        details[key] = amount;
      }
    }
  }
  return {
    ...(Object.keys(details).length ? { details } : {}),
    code,
    message: ERROR_CODES.has(code) ? message : UNKNOWN_SERVER_ERROR_MESSAGE,
    retryable: value.retryable,
  };
};

const readBilling = (value: unknown): BillingDTO | null => {
  if (!isRecord(value)) return null;
  const appTokensSpent = readFiniteNumber(value.appTokensSpent);
  const totalTokens = readFiniteNumber(value.totalTokens);
  const balance = readFiniteNumber(value.balance);
  if (appTokensSpent === null || totalTokens === null || balance === null) {
    return null;
  }
  return { appTokensSpent, totalTokens, balance };
};

const readAssistantMessage = (value: unknown): AssistantMessageDTO | null => {
  if (!isRecord(value) || value.role !== "assistant") return null;
  const id = readNonEmptyString(value.id);
  const content = readString(value.content);
  const modelId = readNonEmptyString(value.modelId);
  const reasoningEffort = readReasoningEffort(value.reasoningEffort);
  const tokens = readFiniteNumber(value.tokens);
  const turnId = readUuid(value.turnId);
  const createdAt = readNonEmptyString(value.createdAt);
  const updatedAt = readNonEmptyString(value.updatedAt);
  if (
    !id ||
    content === null ||
    !modelId ||
    tokens === null ||
    !turnId ||
    !createdAt ||
    !updatedAt
  ) {
    return null;
  }
  return {
    id,
    role: "assistant",
    attachments: readFiles(value.attachments),
    fileResult: readFileResult(value.fileResult),
    computation: readComputation(value.computation),
    webSources: readWebSources(value.webSources),
    content,
    modelId,
    ...(reasoningEffort && { reasoningEffort }),
    tokens,
    turnId,
    createdAt,
    updatedAt,
  };
};

export const readChatTurnSnapshot = (
  value: unknown,
): ChatTurnSnapshot | null => {
  if (!isRecord(value)) return null;
  const turnId = readUuid(value.turnId);
  const clientMessageId = readUuid(value.clientMessageId);
  const conversationId = readNonEmptyString(value.conversationId);
  const modelId = readNonEmptyString(value.modelId);
  const reasoningEffort = readReasoningEffort(value.reasoningEffort);
  const status = readNonEmptyString(value.status);
  const attempt = readPositiveInteger(value.attempt);
  const lastSeq = readNonNegativeInteger(value.lastSeq);
  const partialContent = readString(value.partialContent);
  const createdAt = readNonEmptyString(value.createdAt);
  const updatedAt = readNonEmptyString(value.updatedAt);

  if (
    !turnId ||
    !clientMessageId ||
    !conversationId ||
    !status ||
    !TURN_STATUSES.has(status) ||
    attempt === null ||
    lastSeq === null ||
    partialContent === null ||
    !createdAt ||
    !updatedAt
  ) {
    return null;
  }

  const assistantMessage =
    value.assistantMessage === null
      ? null
      : readAssistantMessage(value.assistantMessage);
  const billing = value.billing === null ? null : readBilling(value.billing);
  const error = value.error === null ? null : readProtocolError(value.error);
  if (
    (value.assistantMessage !== null && assistantMessage?.turnId !== turnId) ||
    (value.billing !== null && !billing) ||
    (value.error !== null && !error)
  ) {
    return null;
  }

  return {
    turnId,
    clientMessageId,
    conversationId,
    ...(modelId && { modelId }),
    ...(modelId && reasoningEffort && { reasoningEffort }),
    status: status as ChatTurnStatus,
    attempt,
    lastSeq,
    partialContent,
    ...(typeof value.cancelRequested === "boolean" && { cancelRequested: value.cancelRequested }),
    computationStatus: readComputationStatus(value.computationStatus),
    webStatus: readWebStatus(value.webStatus),
    assistantMessage,
    billing,
    error,
    createdAt,
    updatedAt,
  };
};

const hasProtocolVersion = (value: Record<string, unknown>) =>
  value.protocolVersion === CHAT_PROTOCOL_VERSION;

export const readChatSendAck = (value: unknown): ChatSendAck | null => {
  if (!isRecord(value) || !hasProtocolVersion(value)) return null;
  if (value.ok === false) {
    const error = readProtocolError(value.error);
    return error
      ? { ok: false, protocolVersion: CHAT_PROTOCOL_VERSION, error }
      : null;
  }
  if (value.ok !== true) return null;
  if (value.disposition !== "accepted" && value.disposition !== "duplicate") {
    return null;
  }
  const turn = readChatTurnSnapshot(value.turn);
  return turn
    ? {
        ok: true,
        protocolVersion: CHAT_PROTOCOL_VERSION,
        disposition: value.disposition,
        turn,
      }
    : null;
};

const readTurnAck = (value: unknown): ChatStatusAck | null => {
  if (!isRecord(value) || !hasProtocolVersion(value)) return null;
  if (value.ok === false) {
    const error = readProtocolError(value.error);
    return error
      ? { ok: false, protocolVersion: CHAT_PROTOCOL_VERSION, error }
      : null;
  }
  if (value.ok !== true) return null;
  const turn = readChatTurnSnapshot(value.turn);
  return turn
    ? { ok: true, protocolVersion: CHAT_PROTOCOL_VERSION, turn }
    : null;
};

export const readChatStatusAck = readTurnAck;
export const readChatRetryAck = readTurnAck;
export const readChatCancelAck = readTurnAck;

type EventIdentity = {
  turnId: string;
  clientMessageId: string;
  conversationId: string;
  attempt: number;
};

const readEventIdentity = (
  value: Record<string, unknown>,
): EventIdentity | null => {
  if (!hasProtocolVersion(value)) return null;
  const turnId = readUuid(value.turnId);
  const clientMessageId = readUuid(value.clientMessageId);
  const conversationId = readNonEmptyString(value.conversationId);
  const attempt = readPositiveInteger(value.attempt);
  return turnId && clientMessageId && conversationId && attempt !== null
    ? { turnId, clientMessageId, conversationId, attempt }
    : null;
};

export const readChatStreamEvent = (value: unknown): ChatStreamEvent | null => {
  if (
    !isRecord(value) ||
    value.event !== ChatServerEvent.Stream ||
    value.type !== "delta" ||
    !isRecord(value.payload)
  ) {
    return null;
  }
  const identity = readEventIdentity(value);
  const seq = readPositiveInteger(value.payload.seq);
  const chunk = readString(value.payload.chunk);
  return identity && seq !== null && chunk !== null && chunk.length > 0
    ? {
        protocolVersion: CHAT_PROTOCOL_VERSION,
        event: ChatServerEvent.Stream,
        type: "delta",
        ...identity,
        payload: { seq, chunk },
      }
    : null;
};

export const readChatEndEvent = (value: unknown): ChatEndEvent | null => {
  if (
    !isRecord(value) ||
    value.event !== ChatServerEvent.End ||
    value.type !== "completed" ||
    !isRecord(value.payload)
  ) {
    return null;
  }
  const identity = readEventIdentity(value);
  const assistantMessage = readAssistantMessage(value.payload.assistantMessage);
  const billing = readBilling(value.payload.billing);
  if (!identity || !assistantMessage || !billing) return null;
  if (assistantMessage.turnId !== identity.turnId) return null;
  return {
    protocolVersion: CHAT_PROTOCOL_VERSION,
    event: ChatServerEvent.End,
    type: "completed",
    ...identity,
    payload: { assistantMessage, billing },
  };
};

export const readChatErrorEvent = (value: unknown): ChatErrorEvent | null => {
  if (
    !isRecord(value) ||
    value.event !== ChatServerEvent.Error ||
    value.type !== "failed" ||
    !isRecord(value.payload)
  ) {
    return null;
  }
  const identity = readEventIdentity(value);
  const error = readProtocolError(value.payload.error);
  return identity && error
    ? {
        protocolVersion: CHAT_PROTOCOL_VERSION,
        event: ChatServerEvent.Error,
        type: "failed",
        ...identity,
        payload: { error },
      }
    : null;
};

export const makeChatSendEnvelope = ({
  clientMessageId, conversationId, modelId, reasoningEffort, message, files,
}: ChatSendPayload): ChatSendEnvelope => {
  // Never downgrade a damaged persisted request to an effort-less legacy send.
  if (reasoningEffort !== undefined && !readReasoningEffort(reasoningEffort)) {
    throw new TypeError("Invalid reasoning effort in chat request.");
  }
  return {
    protocolVersion: CHAT_PROTOCOL_VERSION,
    event: CHAT_SEND_EVENT,
    type: "request",
    payload: {
      clientMessageId,
      conversationId,
      modelId,
      ...(reasoningEffort !== undefined && { reasoningEffort }),
      message,
      ...(files !== undefined && { files }),
    },
  };
};

export const makeChatCancelEnvelope = (turnId: string): ChatCancelEnvelope => ({
  protocolVersion: CHAT_PROTOCOL_VERSION,
  event: CHAT_CANCEL_EVENT,
  type: "request",
  payload: { turnId },
});

export const makeChatStatusEnvelope = (turnId: string): ChatStatusEnvelope => ({
  protocolVersion: CHAT_PROTOCOL_VERSION,
  event: CHAT_STATUS_EVENT,
  type: "request",
  payload: { turnId },
});

export const makeChatRetryEnvelope = (turnId: string): ChatRetryEnvelope => ({
  protocolVersion: CHAT_PROTOCOL_VERSION,
  event: CHAT_RETRY_EVENT,
  type: "request",
  payload: { turnId },
});

export const createClientMessageId = (): string => {
  if (typeof crypto === "undefined" || !("randomUUID" in crypto)) {
    throw new Error("This browser cannot create a secure chat message ID.");
  }
  return crypto.randomUUID();
};

export const CHAT_ERROR_FALLBACK = "Couldn't get a response. Please try again.";
export const CHAT_CONNECTION_LOST =
  "Connection lost. Check your network and try again.";
export const CHAT_DELIVERY_UNKNOWN =
  "Message delivery could not be confirmed. Retry will reuse the same message.";

const readUnknownErrorMessage = (value: unknown): string | null => {
  if (typeof value === "string") return readNonEmptyString(value);
  if (value instanceof Error) return readNonEmptyString(value.message);
  if (!isRecord(value)) return null;
  if (isRecord(value.response) && isRecord(value.response.data)) {
    const apiMessage = readNonEmptyString(value.response.data.message);
    if (apiMessage) return apiMessage;
  }
  return readNonEmptyString(value.message);
};

export const classifyChatError = (
  error: unknown,
): { reason: "auth-expired" } | { reason: "failed"; message: string } => {
  const message = readUnknownErrorMessage(error);
  const responseStatus =
    isRecord(error) && isRecord(error.response)
      ? readFiniteNumber(error.response.status)
      : null;
  if (responseStatus === 401 || message === "jwt expired") {
    return { reason: "auth-expired" };
  }
  return { reason: "failed", message: message ?? CHAT_ERROR_FALLBACK };
};

export const isBalanceError = (error: ChatProtocolError): boolean =>
  error.code === "INSUFFICIENT_BALANCE" || error.code === "BALANCE_LIMIT_EXCEEDED";

export type BalanceNotice = { error: ChatProtocolError; requestRejected: boolean };
