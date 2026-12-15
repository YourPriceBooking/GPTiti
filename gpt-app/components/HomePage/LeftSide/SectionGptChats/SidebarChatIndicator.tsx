import { useAppSelector } from "@/redux/hooks";
import { selectSidebarIndicators } from "@/redux/chat/selectors";
import styles from "./SectionGptChats.module.css";

export default function SidebarChatIndicator(target: { chatId: string } | { projectId: string }) {
  const status = useAppSelector((state) => {
    const { byChat, byProject } = selectSidebarIndicators(state);
    return "chatId" in target ? byChat.get(target.chatId) : byProject.get(target.projectId);
  });
  if (!status) return null;
  const responding = status === "responding";

  return (
    <span
      className={styles.activeIndicator}
      data-responding={responding || undefined}
      role="img"
      aria-label={responding ? "Generating response" : "Unread response"}
    />
  );
}
