import { useAppSelector } from "@/redux/hooks";
import { selectRespondingChatIds } from "@/redux/chat/selectors";
import styles from "./SectionGptChats.module.css";

export default function SidebarChatIndicator({ chatId, isActive }: { chatId: string; isActive: boolean }) {
  const responding = useAppSelector((state) => selectRespondingChatIds(state).has(chatId));
  if (!isActive && !responding) return null;

  return (
    <span
      className={styles.activeIndicator}
      data-responding={responding || undefined}
      role={responding ? "img" : undefined}
      aria-label={responding ? "Generating response" : undefined}
      aria-hidden={responding ? undefined : true}
    />
  );
}
