import type { Chat, Project } from "../../types/types";

export type SidebarIndicator = "responding" | "unread";

export function sidebarIndicators(
  chats: readonly Pick<Chat, "id" | "project">[],
  projects: readonly Pick<Project, "id" | "conversationIds">[],
  responding: ReadonlySet<string>,
  unreadReplies: Readonly<Record<string, string>>,
) {
  const byChat = new Map<string, SidebarIndicator>();
  const byProject = new Map<string, SidebarIndicator>();
  for (const id of Object.keys(unreadReplies)) byChat.set(id, "unread");
  for (const id of responding) byChat.set(id, "responding");
  if (!byChat.size) return { byChat, byProject };

  // A new project chat can be linked before the sidebar list refreshes.
  // Prefer the current chat's project over an older cached folder listing.
  const owners = new Map<string, string>();
  for (const project of projects) {
    for (const chat of project.conversationIds ?? []) {
      if (byChat.has(chat._id)) owners.set(chat._id, project.id);
    }
  }
  for (const chat of chats) {
    if (chat.project && byChat.has(chat.id)) owners.set(chat.id, chat.project.id);
  }
  for (const [chatId, status] of byChat) {
    const projectId = owners.get(chatId);
    if (projectId && byProject.get(projectId) !== "responding") {
      byProject.set(projectId, status);
    }
  }
  return { byChat, byProject };
}
