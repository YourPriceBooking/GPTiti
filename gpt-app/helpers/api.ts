import { readFilePreparation } from "@/lib/files/preparation";
import { axiosInstance } from "@/lib/axiosInstance";
import type {
  Conversation,
  ConversationMessage,
  ClaimTokenResponse,
  UploadFileResponse,
  ApiProject,
  CreateProjectPayload,
  UpdateProjectPayload,
  AddProjectConversationsResponse,
  RemoveProjectConversationResponse,
  TokenTransferRecipientResponse,
  SendTokensPayload,
  SendTokensResponse,
} from "@/types/api.types";

export const api = {
  prepareFile: async (id: string, modelId: string, signal?: AbortSignal) => {
    const res = await axiosInstance.post(`/files/${encodeURIComponent(id)}/prepare`, { modelId }, { signal, timeout: 65_000 });
    return readFilePreparation(res.data);
  },
  getTokenHistory: async (
    params: import("@/types/tokenHistory.types").HistoryQuery,
    signal?: AbortSignal,
  ) => {
    const res = await axiosInstance.get<
      import("@/types/tokenHistory.types").HistoryPage
    >("/users/token-history", { params, signal, timeout: 15_000 });
    return res.data;
  },
  getTokenHistorySummary: async (
    params: Pick<
      import("@/types/tokenHistory.types").HistoryQuery,
      "from" | "to" | "timeZone"
    >,
    signal?: AbortSignal,
  ) => {
    const res = await axiosInstance.get<
      import("@/types/tokenHistory.types").HistorySummary
    >("/users/token-history/summary", { params, signal, timeout: 15_000 });
    return res.data;
  },
  getTokenHistoryDayCharges: async (
    day: string,
    params: Pick<
      import("@/types/tokenHistory.types").HistoryQuery,
      "timeZone" | "cursor"
    >,
    signal?: AbortSignal,
  ) => {
    const res = await axiosInstance.get<
      import("@/types/tokenHistory.types").DetailedHistory
    >(`/users/token-history/days/${encodeURIComponent(day)}/charges`, {
      params,
      signal,
      timeout: 15_000,
    });
    return res.data;
  },
  getBalance: async (signal?: AbortSignal) => {
    const res = await axiosInstance.get("/users/balance", {
      signal,
      timeout: 15_000,
    });
    return res.data;
  },
  getTokenOperation: async (id: string, signal?: AbortSignal) => {
    const res = await axiosInstance.get<
      import("@/types/api.types").TokenOperation
    >(`/users/token-operations/${encodeURIComponent(id)}`, {
      signal,
      timeout: 15_000,
    });
    return res.data;
  },
  uploadFile: async (file: File, signal?: AbortSignal) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await axiosInstance.post<UploadFileResponse>(
      "/files",
      formData,
      { headers: { "Content-Type": "multipart/form-data" }, signal, timeout: 65_000 },
    );
    return res.data;
  },
  createConversation: async (modelId: string, title?: string) => {
    const res = await axiosInstance.post<Conversation>("/conversations", {
      title,
      modelId,
    });
    return res.data;
  },
  getConversations: async () => {
    const res = await axiosInstance.get<Conversation[]>("/conversations", { timeout: 30_000 });
    return res.data;
  },
  deleteConversation: async (id: string, deleteFiles = false) => {
    const res = await axiosInstance.delete<{ success: boolean }>(
      `/conversations/${id}`,
      { params: { deleteFiles } },
    );
    return res.data;
  },
  renameConversation: async (id: string, title: string) => {
    const res = await axiosInstance.patch<{ success: boolean; chat?: Conversation }>(
      "/conversations/rename-conversation",
      {
        id,
        title,
      },
    );
    return res.data;
  },
  updateConversationPin: async (id: string, pinned: boolean) => {
    const res = await axiosInstance.patch<Conversation>(
      `/conversations/${id}`,
      {
        pinned,
      },
    );
    return res.data;
  },
  updateProjectConversationPin: async (projectId: string, conversationId: string, pinned: boolean) => {
    const res = await axiosInstance.patch<{ projectId: string; conversationId: string; projectPinnedAt: string | null }>(
      `/project/${projectId}/conversations/${conversationId}/pin`, { pinned },
    );
    return res.data;
  },
  forkConversation: async (id: string, messageId: string, requestId: string, signal: AbortSignal) => {
    const res = await axiosInstance.post<{ conversationId: string }>(
      `/conversations/${encodeURIComponent(id)}/fork`,
      { messageId, requestId },
      { signal, timeout: 30_000 },
    );
    return res.data.conversationId;
  },
  getConversationMessages: async (
    id: string, signal?: AbortSignal, params?: { around: string } | { before: string },
  ) => {
    const res = await axiosInstance.get<ConversationMessage[]>(
      `/conversations/${id}/messages`,
      { signal, params, timeout: 15_000 },
    );
    return res.data;
  },
  claimToken: async () => {
    const res =
      await axiosInstance.post<ClaimTokenResponse>("/users/claim-token");
    return res.data;
  },
  getTokenTransferRecipient: async (email: string, signal?: AbortSignal) => {
    const res = await axiosInstance.get<TokenTransferRecipientResponse>(
      "/users/token-transfers/recipient",
      { params: { email }, signal },
    );
    return res.data;
  },
  sendTokens: async (payload: SendTokensPayload) => {
    const res = await axiosInstance.post<SendTokensResponse>(
      "/users/token-transfers",
      payload,
    );
    return res.data;
  },
  getProjects: async () => {
    const res = await axiosInstance.get<ApiProject[]>("/project/");
    return res.data;
  },
  getProject: async (id: string) => {
    const res = await axiosInstance.get<ApiProject>(`/project/${id}`);
    return res.data;
  },
  createProject: async (payload: CreateProjectPayload) => {
    const res = await axiosInstance.post<ApiProject>("/project/", payload);
    return res.data;
  },
  updateProject: async (id: string, payload: UpdateProjectPayload) => {
    const res = await axiosInstance.patch<ApiProject>(
      `/project/${id}`,
      payload,
    );
    return res.data;
  },
  deleteProject: async (id: string, deleteChats = false, deleteFiles = false) => {
    const res = await axiosInstance.delete<{ success: boolean }>(
      `/project/${id}`,
      { params: { deleteChats, deleteFiles } },
    );
    return res.data;
  },
  addProjectConversations: async (id: string, conversationIds: string[]) => {
    const res = await axiosInstance.post<AddProjectConversationsResponse>(
      `/project/${id}/conversations`,
      { conversationIds },
    );
    return res.data;
  },
  removeProjectConversation: async (
    projectId: string,
    conversationId: string,
  ) => {
    const res = await axiosInstance.delete<RemoveProjectConversationResponse>(
      `/project/${projectId}/conversations/${conversationId}`,
    );
    return res.data;
  },
};
