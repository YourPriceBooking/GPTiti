import { useEffect, useRef, useState } from "react";
import { api } from "@/helpers/api";
import { beforeOverlap, isServerId, readHistoryMessage } from "@/lib/chat/branch";
import type { Message } from "@/types/types";

const PAGE_SIZE = 20;

function reveal(id: string) {
  const target = document.getElementById("reply-" + id);
  const scroll = target?.closest<HTMLElement>("[data-chat-scroll]");
  if (!target || !scroll) return false;
  target.focus({ preventScroll: true });
  // scrollIntoView also moves the workspace, clipping the breadcrumb bar.
  scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
  target.dataset.located = "true";
  return true;
}

// MessageList is keyed by chat ID. Additional pages are view-only and must
// never change the active model, cost estimate, unread state or request payload.
export function useBranchHistory(chatId: string, live: Message[], enabled: boolean) {
  const [earlier, setEarlier] = useState<Message[]>([]);
  const [source, setSource] = useState<Message[]>([]);
  const [end, setEnd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<"source" | "previous">();
  const [attempt, setAttempt] = useState(0);
  const page = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    let frame = requestAnimationFrame(async () => {
      if (!location.pathname.endsWith("/chats/" + chatId)) return;
      const id = location.hash.match(/^#reply-([a-f0-9]{24})$/i)?.[1];
      if (!id || reveal(id)) return;
      setLoading(true);
      setError(undefined);
      try {
        const data = await api.getConversationMessages(chatId, signal, { around: id });
        if (signal.aborted) return;
        if (data.at(-1)?._id !== id) throw new Error("Source reply unavailable");
        setSource(data.map(readHistoryMessage));
        frame = requestAnimationFrame(() => reveal(id));
      } catch {
        if (!signal.aborted) setError("source");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      controller.abort();
      page.current?.abort();
    };
  }, [chatId, attempt, enabled]);

  const recent = [...beforeOverlap(earlier, live), ...live];
  const jump = beforeOverlap(source, recent);
  const gap = jump.length > 0 && jump.length === source.length;
  const messages = [...jump, ...recent];
  const before = (gap ? recent : messages)[0]?.id;
  const canLoad = enabled && !end && isServerId(before) && (gap || messages.length >= PAGE_SIZE);

  async function loadPrevious() {
    if (!canLoad || loading || page.current) return;
    const controller = new AbortController();
    page.current = controller;
    setError(undefined);
    setLoading(true);
    try {
      const data = await api.getConversationMessages(chatId, controller.signal, { before });
      if (controller.signal.aborted) return;
      if (data.some(m => m._id === before)) throw new Error("Invalid history cursor");
      const older = data.map(readHistoryMessage);
      const joined = beforeOverlap(source, older);
      if (!gap) {
        setEarlier([...older, ...jump, ...beforeOverlap(earlier, live)]);
        setSource([]);
      } else if (joined.length < source.length || older.length < PAGE_SIZE) {
        setEarlier([...joined, ...older, ...earlier]);
        setSource([]);
      } else {
        setEarlier([...older, ...earlier]);
      }
      setEnd(data.length < PAGE_SIZE);
    } catch {
      if (!controller.signal.aborted) setError("previous");
    } finally {
      page.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return {
    messages, gap, loading, error,
    controlIndex: gap ? jump.length : 0,
    showControl: enabled && (canLoad || loading || !!error),
    load: error === "source" ? () => setAttempt(n => n + 1) : loadPrevious,
  };
}
