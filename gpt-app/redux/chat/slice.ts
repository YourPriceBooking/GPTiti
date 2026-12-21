import { isTerminalTurn, reconcileTurnSnapshot } from "../../lib/chat/chatCancellation";
import { isActiveChatTurn, matchesPendingTurnEvent } from "../../lib/chat/chatDelivery";
import { newestRequestAt } from "../../lib/projects/projectChatOrder";
import { readComputation } from "../../lib/computation/status";
import { historyAppTokens } from "../../lib/chat/historyBilling";
import { readWebSources } from "../../lib/web/sources";
import { readFiles, readFileResult } from "@/lib/files/types";
import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import type { Chat, ChatProject, Message, PendingChatTurn } from "@/types/types";
import type { ConversationProject } from "@/types/api.types";
import type {
  ChatEndEvent,
  ChatErrorEvent,
  ChatStreamEvent,
  ChatTurnSnapshot,
} from "@/lib/chat/chatProtocol";
import {
  confirmedSelection,
  historySelection,
  matchesHistoryTurn,
  mergeServerMessages,
  removeCorrelatedTurnMessages,
  upsertCorrelatedMessage,
} from "@/lib/chat/chatState";
import {
  fetchConversations,
  fetchConversationMessages,
  renameConversation,
  removeConversation,
  updateConversationPin,
} from "./operations";
import { logoutUser, refreshUser } from "../auth/operations";
import { refreshError } from "../auth/slice";

type ChatListStatus = "idle" | "loading" | "loaded" | "error";

interface ChatState {
  // A guide's Try button is a one-shot navigation intent, never persisted.
  guideModelId?: string;
  chatList: Chat[];
  activeChatId: string | null;
  pendingTurns: Record<string, PendingChatTurn>;
  unreadReplies: Record<string, string>;
  isTyping: boolean;
  inputSent: boolean;
  hasInput: boolean;
  templateTick: number;
  status: ChatListStatus;
  error: string | null;
  pinMutations: Record<string, string>;
  listRequest?: { id: string; changed: Record<string, true> };
  messageRequests: Record<string, { id: string; confirmed?: boolean }>;
  // A recovered turn can finish before the first list response.
  beforeList: Record<string, NonNullable<PendingChatTurn["confirmedSelection"]> & { lastRequestAt: string }>;
}

const toChatProject = (
  project?: ConversationProject | null,
): ChatProject | undefined =>
  project
    ? {
        id: project._id,
        title: project.title,
        icon: project.icon,
        color: project.color,
      }
    : undefined;

const randomId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const makeDraftId = () => `draft-${randomId()}`;

const makeDraftChat = (): Chat => ({
  id: makeDraftId(),
  title: null,
  messages: [],
  messagesStatus: "loaded",
  pinnedAt: null,
});

export const isDraftId = (id: string | null | undefined): boolean =>
  typeof id === "string" && id.startsWith("draft-");

const refreshIsTyping = (state: ChatState) => {
  state.isTyping = Object.values(state.pendingTurns).some(isActiveChatTurn);
};

const findChat = (state: ChatState, conversationId: string) =>
  state.chatList.find((chat) => chat.id === conversationId);

const confirmTurn = (
  state: ChatState,
  turn: PendingChatTurn,
  selection: PendingChatTurn["confirmedSelection"],
  lastRequestAt: string,
) => {
  if (!selection) return;
  // Keep the original request unchanged for idempotent redelivery.
  turn.confirmedSelection = selection;
  const chat = findChat(state, turn.conversationId);
  if (chat) {
    if (state.listRequest) state.listRequest.changed[chat.id] = true;
    const loading = state.messageRequests[chat.id];
    if (loading) loading.confirmed = true;
    chat.modelId = selection.modelId;
    chat.reasoningEffort = selection.reasoningEffort;
  } else {
    state.beforeList[turn.conversationId] = { ...selection, lastRequestAt };
  }
};

const updateTurnMessages = (
  state: ChatState,
  clientMessageId: string,
  update: (message: Message) => void,
) => {
  const turn = state.pendingTurns[clientMessageId];
  if (!turn) return;
  const chat = findChat(state, turn.conversationId);
  if (!chat) return;
  for (const message of chat.messages) {
    if (message.clientMessageId === clientMessageId) update(message);
  }
};

const reconcileSnapshot = (state: ChatState, snapshot: ChatTurnSnapshot) => {
  const turn = state.pendingTurns[snapshot.clientMessageId];
  const reconciled = reconcileTurnSnapshot(turn, snapshot);
  if (!reconciled) return;
  snapshot = reconciled;
  turn.cancelRequested = snapshot.cancelRequested;

  turn.turnId = snapshot.turnId;
  turn.status = snapshot.status;
  turn.attempt = snapshot.attempt;
  turn.lastAppliedSeq = snapshot.lastSeq;
  turn.partialContent =
    snapshot.assistantMessage?.content ?? snapshot.partialContent;
  turn.retryable = snapshot.error?.retryable ?? false;
  turn.errorCode = snapshot.error?.code;
  turn.errorMessage = snapshot.error?.message;
  const selection = confirmedSelection(
    snapshot.assistantMessage,
    confirmedSelection(snapshot, turn.confirmedSelection),
  );
  confirmTurn(state, turn, selection, snapshot.createdAt);

  // A reconnect can deliver the final reply before the conversation list loads.
  if (snapshot.status === "completed" && snapshot.assistantMessage) {
    state.unreadReplies[snapshot.conversationId] = snapshot.assistantMessage.id;
  }
  const chat = findChat(state, snapshot.conversationId);
  if (!chat) {
    if (snapshot.status === "completed") delete state.pendingTurns[snapshot.clientMessageId];
    refreshIsTyping(state);
    return;
  }

  chat.lastRequestAt = newestRequestAt(chat.lastRequestAt, snapshot.createdAt);

  const userMessage = chat.messages.find(
    (message) =>
      message.role === "user" &&
      message.clientMessageId === snapshot.clientMessageId,
  );
  if (userMessage) {
    userMessage.turnId = snapshot.turnId;
    userMessage.attempt = snapshot.attempt;
    userMessage.deliveryStatus = "accepted";
  }

  const existingAssistant = chat.messages.find(
    (message) =>
      message.role === "assistant" &&
      (message.turnId === snapshot.turnId ||
        message.clientMessageId === snapshot.clientMessageId),
  );
  const completedMessage = snapshot.assistantMessage;
  const isCompleted = snapshot.status === "completed" && completedMessage;
  const isFailed = snapshot.status === "failed";
  const assistant: Message = {
    id: completedMessage?.id ?? existingAssistant?.id ?? `client-assistant:${snapshot.clientMessageId}`,
    role: "assistant",
    content: completedMessage?.content ?? snapshot.partialContent,
    attachments: completedMessage?.attachments ?? [],
    fileResult: completedMessage?.fileResult ?? null,
    computation: completedMessage?.computation ?? null,
    computationStatus: snapshot.status === "processing" ? snapshot.computationStatus : null,
    webSources: completedMessage?.webSources ?? [],
    webStatus: snapshot.status === "processing" ? snapshot.webStatus : null,
    modelId: selection?.modelId ?? turn.modelId,
    reasoningEffort: selection?.reasoningEffort,
    tokens:
      snapshot.billing?.appTokensSpent ??
      existingAssistant?.tokens,
    updatedAt: completedMessage?.updatedAt ?? snapshot.updatedAt,
    streaming: !isCompleted && !isFailed,
    error: isFailed ? snapshot.error?.message : undefined,
    errorCode: isFailed ? snapshot.error?.code : undefined,
    retryable: isFailed ? snapshot.error?.retryable : false,
    clientMessageId: snapshot.clientMessageId,
    turnId: snapshot.turnId,
    attempt: snapshot.attempt,
  };
  chat.messages = upsertCorrelatedMessage(chat.messages, assistant);

  if (snapshot.status === "completed") {
    chat.lastMessageAt = completedMessage?.updatedAt ?? snapshot.updatedAt;
    delete state.pendingTurns[snapshot.clientMessageId];
  }
  refreshIsTyping(state);
};

const removeChatById = (state: ChatState, id: string) => {
  delete state.messageRequests[id];
  delete state.beforeList[id];
  delete state.unreadReplies[id];
  state.chatList = state.chatList.filter((chat) => chat.id !== id);
  for (const [clientMessageId, turn] of Object.entries(state.pendingTurns)) {
    if (turn.conversationId === id) delete state.pendingTurns[clientMessageId];
  }

  if (state.activeChatId === id) {
    if (state.chatList.length > 0) {
      state.activeChatId = state.chatList[state.chatList.length - 1].id;
    } else {
      const draft = makeDraftChat();
      state.chatList.push(draft);
      state.activeChatId = draft.id;
    }
    state.hasInput = false;
    state.inputSent = false;
  }
  refreshIsTyping(state);
};

const initialDraft = makeDraftChat();

const initialState: ChatState = {
  chatList: [initialDraft],
  activeChatId: initialDraft.id,
  pendingTurns: {},
  unreadReplies: {},
  isTyping: false,
  inputSent: false,
  hasInput: false,
  templateTick: 0,
  status: "idle",
  error: null,
  pinMutations: {},
  messageRequests: {},
  beforeList: {},
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    setActiveChatId(state, { payload }: PayloadAction<string | null>) {
      state.activeChatId = payload;
    },

    markReplyRead(state, { payload }: PayloadAction<{ chatId: string; messageId: string }>) {
      // A delayed visibility event must not clear a newer reply.
      if (state.unreadReplies[payload.chatId] === payload.messageId) {
        delete state.unreadReplies[payload.chatId];
      }
    },

    requestGuideModel(state, { payload }: PayloadAction<string>) {
      state.guideModelId = payload;
    },

    handleNewChat(state, { payload }: PayloadAction<{ fromHome: true } | { modelId: string } | undefined>) {
      const modelId = payload && ("fromHome" in payload ? state.guideModelId : payload.modelId);
      delete state.guideModelId;
      const emptyDraft = state.chatList.find(
        (chat) => isDraftId(chat.id) && chat.messages.length === 0,
      );
      const draft = emptyDraft ?? makeDraftChat();
      // A reused draft gets a new picker scope and no previous model or level.
      if (emptyDraft) emptyDraft.composerKey = makeDraftId();
      else state.chatList.push(draft);
      draft.modelId = modelId;
      delete draft.reasoningEffort;
      state.activeChatId = draft.id;
      state.hasInput = false;
      state.inputSent = false;
      refreshIsTyping(state);
    },

    addConversation(
      state,
      {
        payload,
      }: PayloadAction<{
        id: string;
        title: string | null;
        modelId?: string;
        reasoningEffort?: Chat["reasoningEffort"];
      }>,
    ) {
      const existing = state.chatList.find((chat) => chat.id === payload.id);
      if (!existing) {
        if (state.listRequest) state.listRequest.changed[payload.id] = true;
        state.chatList.push({
          id: payload.id,
          title: payload.title,
          messages: [],
          messagesStatus: "loaded",
          ...confirmedSelection(payload),
          lastMessageAt: new Date().toISOString(),
          pinnedAt: null,
        });
      }
      state.activeChatId = payload.id;
    },

    promoteDraft(
      state,
      {
        payload,
      }: PayloadAction<{
        draftId: string;
        realId: string;
        title: string | null;
        modelId?: string;
        reasoningEffort?: Chat["reasoningEffort"];
      }>,
    ) {
      const chat = state.chatList.find((item) => item.id === payload.draftId);
      if (!chat) return;
      chat.composerKey ??= payload.draftId;
      chat.id = payload.realId;
      if (state.listRequest) state.listRequest.changed[chat.id] = true;
      if (payload.title) chat.title = payload.title;
      Object.assign(chat, confirmedSelection(payload));
      chat.messagesStatus = "loaded";
      if (state.activeChatId === payload.draftId) {
        state.activeChatId = payload.realId;
      }
    },

    registerPendingTurn(
      state,
      {
        payload,
      }: PayloadAction<{ turn: PendingChatTurn; images?: string[] }>,
    ) {
      const { turn } = payload;
      state.pendingTurns[turn.clientMessageId] = turn;
      const chat = findChat(state, turn.conversationId);
      if (!chat) {
        refreshIsTyping(state);
        return;
      }
      if (chat.title === null) chat.title = turn.message || "Image";
      chat.messages = upsertCorrelatedMessage(chat.messages, {
        id: `client-user:${turn.clientMessageId}`,
        role: "user",
        content: turn.message,
        images: payload.images,
        attachments: readFiles(payload.turn.files),
        clientMessageId: turn.clientMessageId,
        attempt: turn.attempt,
        deliveryStatus: "sending",
      });
      chat.messages = upsertCorrelatedMessage(chat.messages, {
        id: `client-assistant:${turn.clientMessageId}`,
        role: "assistant",
        content: "",
        modelId: turn.modelId,
        streaming: true,
        retryable: false,
        clientMessageId: turn.clientMessageId,
        attempt: turn.attempt,
      });
      chat.lastMessageAt = turn.createdAt;
      refreshIsTyping(state);
    },

    reconcilePendingTurn(
      state,
      { payload }: PayloadAction<ChatTurnSnapshot>,
    ) {
      reconcileSnapshot(state, payload);
    },

    appendPendingTurnChunk(
      state,
      { payload }: PayloadAction<ChatStreamEvent>,
    ) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn || isTerminalTurn(turn) || turn.conversationId !== payload.conversationId) return;
      if (turn.turnId && turn.turnId !== payload.turnId) return;
      if (turn.attempt !== payload.attempt) return;
      if (payload.payload.seq <= turn.lastAppliedSeq) return;
      // Even a gap acknowledges the turn. Recovery must poll its ID instead
      // of redelivering the send while the status request is in flight.
      turn.turnId = payload.turnId;
      if (payload.payload.seq !== turn.lastAppliedSeq + 1) {
        turn.status = "syncing";
        refreshIsTyping(state);
        return;
      }

      turn.status = "processing";
      turn.lastAppliedSeq = payload.payload.seq;
      turn.partialContent += payload.payload.chunk;
      const chat = findChat(state, payload.conversationId);
      if (!chat) return;
      const assistant = chat.messages.find(
        (message) =>
          message.role === "assistant" &&
          (message.turnId === payload.turnId ||
            message.clientMessageId === payload.clientMessageId),
      );
      if (!assistant) return;
      assistant.turnId = payload.turnId;
      assistant.attempt = payload.attempt;
      assistant.content += payload.payload.chunk;
      assistant.streaming = true;
      assistant.error = undefined;
      assistant.retryable = false;
      updateTurnMessages(state, payload.clientMessageId, (message) => {
        if (message.role === "user") {
          message.turnId = payload.turnId;
          message.deliveryStatus = "accepted";
        }
      });
      refreshIsTyping(state);
    },

    completePendingTurn(state, { payload }: PayloadAction<ChatEndEvent>) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn || !matchesPendingTurnEvent(turn, payload)) return;
      const dto = payload.payload.assistantMessage;
      const selection = confirmedSelection(dto, turn.confirmedSelection);
      confirmTurn(state, turn, selection, turn.createdAt);
      state.unreadReplies[payload.conversationId] = dto.id;
      const chat = findChat(state, payload.conversationId);
      if (chat) {
        const existingUser = chat.messages.find(
          (message) =>
            message.role === "user" &&
            message.clientMessageId === payload.clientMessageId,
        );
        if (existingUser) {
          existingUser.turnId = payload.turnId;
          existingUser.deliveryStatus = "accepted";
        }
        chat.messages = upsertCorrelatedMessage(chat.messages, {
          id: dto.id,
          role: "assistant",
          content: dto.content,
          attachments: dto.attachments ?? [],
          fileResult: dto.fileResult ?? null,
          computation: dto.computation ?? null,
          computationStatus: null,
          webSources: dto.webSources ?? [],
          webStatus: null,
          modelId: dto.modelId,
          reasoningEffort: selection?.reasoningEffort,
          tokens: payload.payload.billing.appTokensSpent,
          updatedAt: dto.updatedAt,
          streaming: false,
          retryable: false,
          clientMessageId: payload.clientMessageId,
          turnId: payload.turnId,
          attempt: payload.attempt,
        });
        chat.lastMessageAt = dto.updatedAt;
        chat.lastRequestAt = newestRequestAt(chat.lastRequestAt, turn.createdAt);
      }
      delete state.pendingTurns[payload.clientMessageId];
      refreshIsTyping(state);
    },

    failPendingTurn(state, { payload }: PayloadAction<ChatErrorEvent>) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn || turn.conversationId !== payload.conversationId) return;
      if (turn.turnId && turn.turnId !== payload.turnId) return;
      if (turn.attempt !== payload.attempt) return;
      turn.turnId = payload.turnId;
      turn.status = "failed";
      turn.retryable = payload.payload.error.retryable;
      turn.errorCode = payload.payload.error.code;
      turn.errorMessage = payload.payload.error.message;
      updateTurnMessages(state, payload.clientMessageId, (message) => {
        message.turnId = payload.turnId;
        message.attempt = payload.attempt;
        if (message.role === "user") {
          message.deliveryStatus = "accepted";
        } else {
          message.streaming = false;
          message.error = payload.payload.error.message;
          message.errorCode = payload.payload.error.code;
          message.retryable = payload.payload.error.retryable;
        }
      });
      refreshIsTyping(state);
    },

    markPendingTurnDeliveryUnknown(
      state,
      {
        payload,
      }: PayloadAction<{ clientMessageId: string; message: string }>,
    ) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn || isTerminalTurn(turn)) return;
      turn.status = "delivery_unknown";
      turn.retryable = true;
      turn.errorCode = "DELIVERY_UNKNOWN";
      turn.errorMessage = payload.message;
      updateTurnMessages(state, payload.clientMessageId, (message) => {
        if (message.role === "user") {
          message.deliveryStatus = "failed";
        } else {
          message.streaming = false;
          message.error = payload.message;
          message.errorCode = "DELIVERY_UNKNOWN";
          message.retryable = true;
        }
      });
      refreshIsTyping(state);
    },

    restartPendingTurnDelivery(
      state,
      { payload }: PayloadAction<{ clientMessageId: string }>,
    ) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn) return;
      turn.status = "awaiting_ack";
      turn.errorCode = undefined;
      turn.errorMessage = undefined;
      turn.retryable = false;
      turn.partialContent = "";
      updateTurnMessages(state, payload.clientMessageId, (message) => {
        message.attempt = turn.attempt;
        if (message.role === "user") {
          message.deliveryStatus = "sending";
        } else {
          message.content = "";
          message.streaming = true;
          message.error = undefined;
          message.errorCode = undefined;
          message.retryable = false;
        }
      });
      refreshIsTyping(state);
    },

    rejectPendingTurn(
      state,
      { payload }: PayloadAction<{ clientMessageId: string }>,
    ) {
      const turn = state.pendingTurns[payload.clientMessageId];
      if (!turn) return;
      const chat = findChat(state, turn.conversationId);
      if (chat) {
        chat.messages = removeCorrelatedTurnMessages(
          chat.messages,
          payload.clientMessageId,
        );
      }
      delete state.pendingTurns[payload.clientMessageId];
      refreshIsTyping(state);
    },

    markPendingTurnsSyncing(state) {
      for (const turn of Object.values(state.pendingTurns)) {
        if (isActiveChatTurn(turn)) turn.status = "syncing";
      }
      refreshIsTyping(state);
    },

    deleteDraftChat(state, { payload }: PayloadAction<string>) {
      removeChatById(state, payload);
    },

    renameChat(
      state,
      { payload }: PayloadAction<{ chatId: string; newTitle: string }>,
    ) {
      const chat = state.chatList.find((item) => item.id === payload.chatId);
      if (chat) chat.title = payload.newTitle;
    },

    setHasInput(state, { payload }: PayloadAction<boolean>) {
      state.hasInput = payload;
    },
    setInputSent(state, { payload }: PayloadAction<boolean>) {
      state.inputSent = payload;
    },
    setIsTyping(state, { payload }: PayloadAction<boolean>) {
      state.isTyping = payload;
    },
    bumpTemplateTick(state) {
      state.templateTick += 1;
    },
  },

  extraReducers: (builder) =>
    builder
      .addCase(fetchConversations.pending, (state, { meta }) => {
        state.listRequest = { id: meta.requestId, changed: {} };
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, { payload, meta }) => {
        if (state.listRequest?.id !== meta.requestId) return;
        const changed = state.listRequest.changed;
        delete state.listRequest;
        state.status = "loaded";
        const existingById = new Map(state.chatList.map((chat) => [chat.id, chat]));
        const serverChats = payload.map((conversation) => {
          const existing = existingById.get(conversation._id);
          const recovered = state.beforeList[conversation._id];
          const selection = confirmedSelection(recovered ?? conversation);
          if (existing) {
            // A list requested before the ACK must not roll back that turn.
            const newer = Date.parse(conversation.lastRequestAt ?? conversation.lastMessageAt ?? "") >
              (Date.parse(existing.lastRequestAt ?? existing.lastMessageAt ?? "") || 0);
            if (selection && !changed[existing.id] && (newer || !existing.modelId ||
                (!existing.reasoningEffort && selection.modelId === existing.modelId && selection.reasoningEffort))) {
              existing.modelId = selection.modelId;
              existing.reasoningEffort = selection.reasoningEffort;
            }
            if (conversation.lastMessageAt) {
              existing.lastMessageAt = newestRequestAt(existing.lastMessageAt, conversation.lastMessageAt);
            }
            existing.lastRequestAt = newestRequestAt(existing.lastRequestAt, conversation.lastRequestAt);
            existing.project = toChatProject(conversation.project);
            existing.pinnedAt = conversation.pinnedAt ?? null;
            return existing;
          }
          return {
            id: conversation._id,
            title: conversation.title,
            messages: [],
            messagesStatus: "idle" as const,
            ...selection,
            project: toChatProject(conversation.project),
            lastMessageAt: conversation.lastMessageAt,
            lastRequestAt: newestRequestAt(conversation.lastRequestAt, recovered?.lastRequestAt),
            pinnedAt: conversation.pinnedAt ?? null,
          };
        });
        state.beforeList = {};
        const chatIds = new Set(serverChats.map(chat => chat.id));
        // A first send can promote a draft while this list is still in flight.
        const local = state.chatList.filter(chat =>
          !chatIds.has(chat.id) && (isDraftId(chat.id) || changed[chat.id]),
        );
        state.chatList = [...local, ...serverChats];
        for (const chat of local) chatIds.add(chat.id);
        for (const id of Object.keys(state.unreadReplies)) {
          if (!chatIds.has(id)) delete state.unreadReplies[id];
        }
        if (!state.chatList.some((chat) => chat.id === state.activeChatId)) {
          state.activeChatId = state.chatList[0]?.id ?? null;
        }
      })
      .addCase(fetchConversations.rejected, (state, { payload, meta }) => {
        if (state.listRequest?.id !== meta.requestId) return;
        delete state.listRequest;
        state.status = "error";
        state.error = payload ?? "Failed to load conversations";
      })
      .addCase(fetchConversationMessages.pending, (state, { meta }) => {
        state.messageRequests[meta.arg] = { id: meta.requestId };
        const chat = findChat(state, meta.arg);
        // A conflict re-reads an already open conversation in the background.
        // A loading screen would unmount the first-message editor and its files.
        if (chat && chat.messagesStatus !== "loaded") chat.messagesStatus = "loading";
      })
      .addCase(fetchConversationMessages.fulfilled, (state, { payload, meta }) => {
        const request = state.messageRequests[payload.id];
        if (meta.arg !== payload.id || request?.id !== meta.requestId) return;
        delete state.messageRequests[payload.id];
        const chat = findChat(state, payload.id);
        if (!chat) return;
        const serverMessages: Message[] = payload.messages.map((message) => ({
          id: message._id,
          role: message.role,
          content: message.content,
          attachments: readFiles(message.attachments),
          fileResult: readFileResult(message.fileResult),
          computation: readComputation(message.computation),
          computationStatus: null,
          webSources: readWebSources(message.webSources),
          images: undefined,
          tokens: historyAppTokens(message),
          ...confirmedSelection(message),
          updatedAt: message.updatedAt ?? message.createdAt,
          clientMessageId: message.clientMessageId ?? undefined,
          turnId: message.turnId ?? undefined,
          attempt: message.attempt ?? undefined,
          streaming: false,
          deliveryStatus:
            message.role === "user" && message.clientMessageId
              ? "accepted"
              : undefined,
        }));
        const selection = historySelection(chat, serverMessages);
        if (selection && !request.confirmed) {
          chat.modelId = selection.modelId;
          chat.reasoningEffort = selection.reasoningEffort;
        }
        chat.messages = mergeServerMessages(chat.messages, serverMessages);
        for (const turn of Object.values(state.pendingTurns)) {
          if (turn.conversationId !== payload.id) continue;
          const accepted = serverMessages.find(message =>
            message.role === "user" && matchesHistoryTurn(message, turn),
          );
          if (!turn.turnId && accepted?.turnId) {
            turn.turnId = accepted.turnId;
            if (turn.status === "awaiting_ack" || turn.status === "delivery_unknown") {
              turn.status = "syncing";
            }
          }
          const completed = serverMessages.find(message =>
            message.role === "assistant" && matchesHistoryTurn(message, turn),
          );
          if (completed) {
            // A lost ACK/end may already have been resolved in history.
            // Never replace the server answer with the persisted partial.
            chat.messages = chat.messages.filter(message =>
              message.id !== `client-assistant:${turn.clientMessageId}`,
            );
            if (!request.confirmed && completed === serverMessages.at(-1)) {
              const actual = confirmedSelection(completed, turn.confirmedSelection);
              confirmTurn(state, turn, actual, turn.createdAt);
              chat.lastRequestAt = newestRequestAt(chat.lastRequestAt, turn.createdAt);
            }
            delete state.pendingTurns[turn.clientMessageId];
            continue;
          }
          const existingUser = chat.messages.find(
            (message) =>
              message.role === "user" &&
              message.clientMessageId === turn.clientMessageId,
          );
          if (!accepted) chat.messages = upsertCorrelatedMessage(chat.messages, {
            id: existingUser?.id ?? `client-user:${turn.clientMessageId}`,
            role: "user",
            content: turn.message,
            clientMessageId: turn.clientMessageId,
            turnId: turn.turnId ?? undefined,
            attempt: turn.attempt,
            deliveryStatus:
              turn.status === "delivery_unknown"
                ? "failed"
                : turn.status === "awaiting_ack"
                  ? "sending"
                  : "accepted",
          });
          const existingAssistant = chat.messages.find(
            (message) =>
              message.role === "assistant" &&
              matchesHistoryTurn(message, turn),
          );
          chat.messages = upsertCorrelatedMessage(chat.messages, {
            id:
              existingAssistant?.id ??
              `client-assistant:${turn.clientMessageId}`,
            role: "assistant",
            content: turn.partialContent,
            modelId: turn.confirmedSelection?.modelId ?? turn.modelId,
            reasoningEffort: turn.confirmedSelection?.reasoningEffort,
            clientMessageId: turn.clientMessageId,
            turnId: turn.turnId ?? undefined,
            attempt: turn.attempt,
            streaming: isActiveChatTurn(turn),
            error: turn.errorMessage,
            errorCode: turn.errorCode,
            retryable: turn.retryable,
          });
        }
        refreshIsTyping(state);
        chat.messagesStatus = "loaded";
      })
      .addCase(
        fetchConversationMessages.rejected,
        (state, { payload, meta }) => {
          if (state.messageRequests[meta.arg]?.id !== meta.requestId) return;
          delete state.messageRequests[meta.arg];
          const chat = findChat(state, meta.arg);
          if (chat && chat.messagesStatus !== "loaded") chat.messagesStatus = meta.aborted ? "idle" : "error";
          if (meta.aborted) return;
          state.error = payload ?? "Failed to load messages";
        },
      )
      .addCase(removeConversation.fulfilled, (state, { payload }) => {
        removeChatById(state, payload);
      })
      .addCase(renameConversation.fulfilled, (state, { payload }) => {
        const chat = findChat(state, payload.id);
        if (chat) chat.title = payload.title;
      })
      .addCase(removeConversation.rejected, (state, { payload }) => {
        state.error = payload ?? "Failed to delete conversation";
      })
      .addCase(updateConversationPin.pending, (state, { meta }) => {
        state.pinMutations[meta.arg.id] = meta.requestId;
      })
      .addCase(updateConversationPin.fulfilled, (state, { payload, meta }) => {
        if (state.pinMutations[meta.arg.id] !== meta.requestId) return;
        const chat = findChat(state, meta.arg.id);
        if (chat) chat.pinnedAt = payload.pinnedAt ?? null;
        delete state.pinMutations[meta.arg.id];
      })
      .addCase(updateConversationPin.rejected, (state, { meta }) => {
        if (state.pinMutations[meta.arg.id] !== meta.requestId) return;
        delete state.pinMutations[meta.arg.id];
      })
      .addMatcher(
        isAnyOf(logoutUser.fulfilled, refreshError, refreshUser.rejected),
        (state) => {
          const draft = makeDraftChat();
          delete state.guideModelId;
          state.chatList = [draft];
          state.activeChatId = draft.id;
          state.pendingTurns = {};
          state.unreadReplies = {};
          state.isTyping = false;
          state.inputSent = false;
          state.hasInput = false;
          state.status = "idle";
          state.error = null;
          state.pinMutations = {};
          delete state.listRequest;
          state.messageRequests = {};
          state.beforeList = {};
        },
      ),
});

export const {
  setActiveChatId,
  markReplyRead,
  handleNewChat,
  requestGuideModel,
  addConversation,
  promoteDraft,
  registerPendingTurn,
  reconcilePendingTurn,
  appendPendingTurnChunk,
  completePendingTurn,
  failPendingTurn,
  markPendingTurnDeliveryUnknown,
  restartPendingTurnDelivery,
  rejectPendingTurn,
  markPendingTurnsSyncing,
  deleteDraftChat,
  renameChat,
  setHasInput,
  setInputSent,
  setIsTyping,
  bumpTemplateTick,
} = chatSlice.actions;

export const chatReducer = chatSlice.reducer;
