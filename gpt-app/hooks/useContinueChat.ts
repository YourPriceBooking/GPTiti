import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { isMaintenancePaused } from "@/lib/release/maintenance";
import { LIBRARY_ENABLED } from "@/lib/files/library";
import { captureTokenHistoryDraft } from "@/lib/tokenHistoryDraft";
import { api } from "@/helpers/api";
import { getAuthGeneration, isCurrentAuthGeneration } from "@/lib/authSession";
import { isServerId } from "@/lib/chat/branch";
import { createClientMessageId } from "@/lib/chat/chatProtocol";
import { fetchConversations } from "@/redux/chat/operations";
import { useAppDispatch } from "@/redux/hooks";
import { fetchProject } from "@/redux/projects/operations";
import { store } from "@/redux/store";

export function useContinueChat(chatId: string) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [pending, setPending] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const attempts = useRef(new Map<string, string>());

  useEffect(() => () => active.current?.abort(), []);

  async function start(messageId: string) {
    if (isMaintenancePaused() || active.current || !isServerId(chatId) || !isServerId(messageId)) return;
    const generation = getAuthGeneration();
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && isCurrentAuthGeneration(generation) &&
      store.getState().chat.activeChatId === chatId;
    if (!current()) return;
    active.current = controller;
    setPending(messageId);
    setFailed(undefined);
    try {
      // A timeout can mean the transaction committed but the reply was lost.
      // Keep the same key through retries of either the POST or list refresh.
      const requestId = attempts.current.get(messageId) ?? createClientMessageId();
      attempts.current.set(messageId, requestId);
      const id = await api.forkConversation(chatId, messageId, requestId, controller.signal);
      if (!current()) return;
      if (!isServerId(id) || id === chatId) throw new Error("Invalid continuation");
      await dispatch(fetchConversations({ inlineError: true })).unwrap();
      if (!current()) return;
      const chat = store.getState().chat.chatList.find(item => item.id === id);
      if (chat?.fork?.conversationId !== chatId || chat.fork.messageId !== messageId) {
        throw new Error("New chat is not available yet");
      }
      if (chat.project) void dispatch(fetchProject(chat.project.id));
      // The library normally keeps a per-chat draft. In legacy builds use
      // the existing owner- and pathname-scoped in-memory return buffer.
      if (!LIBRARY_ENABLED) captureTokenHistoryDraft();
      router.push(`/chats/${id}#continue`, { scroll: false });
      // Stay locked until navigation unmounts this list.
    } catch {
      if (current()) {
        active.current = null;
        setPending(undefined);
        setFailed(messageId);
      }
    }
  }
  return { pending, failed, start };
}
