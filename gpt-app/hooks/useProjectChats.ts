"use client";

import { useCallback, useEffect, useMemo } from "react";

import { selectIsLoggedIn } from "@/redux/auth/selectors";
import { selectChatList } from "@/redux/chat/selectors";
import { fetchConversations } from "@/redux/chat/operations";
import { isDraftId } from "@/redux/chat/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  addProjectConversations,
  fetchProject,
  removeProjectConversation,
} from "@/redux/projects/operations";
import { selectProjectList } from "@/redux/projects/selectors";
import {
  selectActiveProjectId,
  selectAddChatsProjectId,
} from "@/redux/ui/selectors";
import { newestRequestAt } from "@/lib/projects/projectChatOrder";
import { confirmedSelection } from "@/lib/chat/chatState";
import type { Chat } from "@/types/types";

export function useProjectChats() {
  const dispatch = useAppDispatch();

  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const chatList = useAppSelector(selectChatList);
  const projectList = useAppSelector(selectProjectList);
  const activeProjectId = useAppSelector(selectActiveProjectId);
  const addChatsProjectId = useAppSelector(selectAddChatsProjectId);

  const activeProject = projectList.find((p) => p.id === activeProjectId);
  const addChatsProject = projectList.find((p) => p.id === addChatsProjectId);

  const projectChats = useMemo<Chat[]>(
    () =>
      (activeProject?.conversationIds ?? []).map((conv) => {
        const loaded = chatList.find((c) => c.id === conv._id);
        return {
          id: conv._id,
          title: loaded?.title ?? conv.title ?? null,
          preview: conv.summary,
          ...(confirmedSelection(loaded) ?? confirmedSelection(conv)),
          lastMessageAt: conv.lastMessageAt ?? loaded?.lastMessageAt,
          lastRequestAt: newestRequestAt(conv.lastRequestAt, loaded?.lastRequestAt),
          createdAt: conv.createdAt ?? loaded?.createdAt,
          messages: loaded?.messages ?? [],
          messagesStatus: loaded?.messagesStatus ?? "idle",
          projectPinnedAt: conv.projectPinnedAt ?? null,
          pinnedAt: conv.pinnedAt ?? loaded?.pinnedAt ?? null,
        };
      }),
    [activeProject?.conversationIds, chatList],
  );

  const availableChatsForProject = useMemo(() => {
    const inProject = new Set(
      (addChatsProject?.conversationIds ?? []).map((c) => c._id),
    );
    return chatList.filter(
      (c) => !isDraftId(c.id) && c.title !== null && !inProject.has(c.id),
    );
  }, [chatList, addChatsProject?.conversationIds]);

  useEffect(() => {
    if (!isLoggedIn || !activeProjectId) return;
    dispatch(fetchProject(activeProjectId));
  }, [isLoggedIn, activeProjectId, dispatch]);

  useEffect(() => {
    if (!isLoggedIn || !addChatsProjectId) return;
    dispatch(fetchProject(addChatsProjectId));
  }, [isLoggedIn, addChatsProjectId, dispatch]);

  const linkConversations = useCallback(
    (projectId: string, conversationIds: string[]) => {
      if (conversationIds.length === 0) return;
      void dispatch(
        addProjectConversations({ projectId, conversationIds }),
      ).then((action) => {
        if (addProjectConversations.fulfilled.match(action)) {
          dispatch(fetchConversations());
        }
      });
    },
    [dispatch],
  );

  const unlinkConversation = useCallback(
    (conversationId: string) => {
      if (!activeProjectId) return;
      void dispatch(
        removeProjectConversation({
          projectId: activeProjectId,
          conversationId,
        }),
      ).then((action) => {
        if (removeProjectConversation.fulfilled.match(action)) {
          dispatch(fetchConversations());
        }
      });
    },
    [dispatch, activeProjectId],
  );

  return {
    projectList,
    activeProject,
    addChatsProject,
    addChatsProjectId,
    projectChats,
    availableChatsForProject,
    linkConversations,
    unlinkConversation,
  };
}
