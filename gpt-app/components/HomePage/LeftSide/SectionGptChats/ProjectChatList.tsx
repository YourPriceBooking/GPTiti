"use client";

import { useEffect, useRef, useState } from "react";
import type { Chat, Project } from "@/types/types";
import { useAppDispatch } from "@/redux/hooks";
import { fetchProject } from "@/redux/projects/operations";
import { newestRequestAt, sortProjectChats } from "@/lib/projects/projectChatOrder";
import ProjectChatActions from "./ProjectChatActions";
import SidebarChatIndicator from "./SidebarChatIndicator";
import BranchIcon from "@/components/common/BranchIcon";
import SidebarTitle from "./SidebarTitle";
import styles from "./SectionGptChats.module.css";

export default function ProjectChatList({
  id,
  project,
  chats,
  activeChatId,
  onOpenChat,
  onRenameChat,
}: {
  id: string;
  project: Project;
  chats: Chat[];
  activeChatId: string | null;
  onOpenChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
}) {
  const dispatch = useAppDispatch();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const cancelledRename = useRef(false);
  const [retry, setRetry] = useState(0);

  // Fetch only expanded projects; never change the selected project or route.
  useEffect(() => {
    let current = true;
    void dispatch(fetchProject(project.id)).then((action) => {
      if (current) {
        setStatus(fetchProject.fulfilled.match(action) ? "ready" : "error");
      }
    });
    return () => { current = false; };
  }, [dispatch, project.id, retry]);

  const conversations = project.conversationIds ?? [];
  const chatsById = new Map(chats.map((chat) => [chat.id, chat]));
  const sorted = sortProjectChats(conversations.map((chat) => {
    const loaded = chatsById.get(chat._id);
    return {
      ...chat,
      title: loaded?.title ?? chat.title,
      lastRequestAt: newestRequestAt(chat.lastRequestAt, loaded?.lastRequestAt),
    };
  }));

  return (
    <div id={id} className={styles.projectChats}>
      {sorted.length > 0 && (
        <ul className={styles.projectChatList} aria-label={`Chats in ${project.title}`}>
          {sorted.map((chat) => {
            const isActive = activeChatId === chat._id;
            const title = chat.title || "Untitled chat";
            return (
              <li key={chat._id} className={`${styles.projectChatRow} ${isActive ? styles.projectChatActive : ""}`}>
                {renaming?.id === chat._id ? (
                  <input
                    autoFocus
                    aria-label="Rename project chat"
                    className={styles.projectChatRename}
                    value={renaming.title}
                    maxLength={60}
                    onChange={(event) => setRenaming({ id: chat._id, title: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                      if (event.key === "Escape") { cancelledRename.current = true; setRenaming(null); }
                    }}
                    onBlur={() => {
                      if (cancelledRename.current) return;
                      const next = renaming.title.trim();
                      if (next && next !== title) onRenameChat(chat._id, next);
                      setRenaming(null);
                    }}
                  />
                ) : (
                <button
                  type="button"
                  className={`${styles.projectChatButton} ${isActive ? styles.projectChatActive : ""}`}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onOpenChat(chat._id)}
                >
                  {chatsById.get(chat._id)?.fork ? (
                    <span className={styles.branchTitle}>
                      <BranchIcon size={14} />
                      <SidebarTitle title={title} />
                    </span>
                  ) : <SidebarTitle title={title} />}
                </button>
                )}
                <ProjectChatActions project={project} chat={chat} onRename={() => {
                  cancelledRename.current = false;
                  setRenaming({ id: chat._id, title });
                }} />
                <SidebarChatIndicator chatId={chat._id} />
              </li>
            );
          })}
        </ul>
      )}
      {status === "loading" && project.conversationIds === undefined && <p className={styles.projectChatsNotice} role="status">Loading chats…</p>}
      {status === "ready" && sorted.length === 0 && <p className={styles.projectChatsNotice}>No chats yet</p>}
      {status === "error" && (
        <div className={styles.projectChatsNotice} role="status">
          Could not load chats.
          <button type="button" className={styles.projectChatsRetry} onClick={() => {
            setStatus("loading");
            setRetry((value) => value + 1);
          }}>Try again</button>
        </div>
      )}
    </div>
  );
}
