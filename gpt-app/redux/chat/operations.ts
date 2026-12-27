import { createAsyncThunk } from "@reduxjs/toolkit";
import { api } from "@/helpers/api";
import { AuthSessionChangedError, getAuthGeneration, isCurrentAuthGeneration } from "@/lib/authSession";
import type { Conversation, ConversationMessage } from "@/types/api.types";

const errMessage = (e: unknown, fallback: string) => {
  const err = e as { response?: { data?: { message?: string } } };
  return err.response?.data?.message ?? fallback;
};

/** Load the user's conversation list for the sidebar. */
export const fetchConversations = createAsyncThunk<
  Conversation[],
  { inlineError: true } | void,
  { rejectValue: string; rejectedMeta: { inlineError: boolean } }
>("chat/fetchConversations", async (options, thunkApi) => {
  try {
    return await api.getConversations();
  } catch (e) {
    return thunkApi.rejectWithValue(
      errMessage(e, "Failed to load conversations"),
      { inlineError: !!options?.inlineError },
    );
  }
});

/** Create a new conversation on the server (lazily, on first send). */
export const createConversation = createAsyncThunk<
  Conversation,
  { modelId: string; title?: string },
  { rejectValue: string }
>("chat/createConversation", async ({ modelId, title }, thunkApi) => {
  try {
    return await api.createConversation(modelId, title);
  } catch (e) {
    return thunkApi.rejectWithValue(
      errMessage(e, "Failed to create conversation"),
    );
  }
});

/** Load all messages of a single conversation. */
export const fetchConversationMessages = createAsyncThunk<
  { id: string; messages: ConversationMessage[] },
  string,
  { rejectValue: string }
>("chat/fetchConversationMessages", async (id, thunkApi) => {
  try {
    const messages = await api.getConversationMessages(id, thunkApi.signal);
    return { id, messages };
  } catch (e) {
    return thunkApi.rejectWithValue(errMessage(e, "Failed to load messages"));
  }
});

/** Delete a conversation on the server, then remove it locally. */
export const removeConversation = createAsyncThunk<
  string,
  string | { id: string; deleteFiles: boolean },
  { rejectValue: string }
>("chat/removeConversation", async (arg, thunkApi) => {
  const { id, deleteFiles } = typeof arg === "string" ? { id: arg, deleteFiles: false } : arg;
  try {
    await api.deleteConversation(id, deleteFiles);
    return id;
  } catch (e) {
    return thunkApi.rejectWithValue(
      errMessage(e, "Failed to delete conversation"),
    );
  }
});

export const updateConversationPin = createAsyncThunk<
  Conversation,
  { id: string; pinned: boolean },
  { rejectValue: string }
>(
  "chat/updateConversationPin",
  async ({ id, pinned }, thunkApi) => {
    try {
      return await api.updateConversationPin(id, pinned);
    } catch (e) {
      return thunkApi.rejectWithValue(
        errMessage(e, "Failed to update chat pin"),
      );
    }
  },
  {
    condition: ({ id }, { getState }) => {
      const state = getState() as {
        chat: { pinMutations: Record<string, string> };
      };
      return state.chat.pinMutations[id] === undefined;
    },
  },
);

// The same conversation can be edited from several places before a PATCH finishes.
const renameWrites = new Map<string, Promise<string>>();

export const renameConversation = createAsyncThunk<
  { id: string; title: string },
  { id: string; title: string },
  { rejectValue: string }
>("chat/renameConversation", async ({ id, title }, thunkApi) => {
  const generation = getAuthGeneration();
  const key = `${generation}:${id}`;
  const previous = renameWrites.get(key);
  const write = async () => {
    if (!isCurrentAuthGeneration(generation)) throw new AuthSessionChangedError();
    thunkApi.signal.throwIfAborted();
    const result = await api.renameConversation(id, title);
    return result.chat?.title ?? title;
  };
  const request = previous ? previous.then(write, write) : write();
  renameWrites.set(key, request);
  try {
    return { id, title: await request };
  } catch (e) {
    return thunkApi.rejectWithValue(
      errMessage(e, "Failed to rename conversation"),
    );
  } finally {
    if (renameWrites.get(key) === request) renameWrites.delete(key);
  }
});
