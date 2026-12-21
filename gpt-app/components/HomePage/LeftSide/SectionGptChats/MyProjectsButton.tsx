"use client";

import Image from "next/image";
import ProjectIcon from "@/components/common/ProjectIcon/ProjectIcon";
import ActionTooltip, { SIDEBAR_TOOLTIP_DELAY_MS } from "@/components/common/ActionTooltip/ActionTooltip";
import SidebarIconButton from "./SidebarIconButton";
import styles from "./SectionGptChats.module.css";

const createProjectLabel = "Create new project";

type MyProjectsButtonProps = {
  variant: "shortcut" | "expandable";
  projectsCount: number;
  expanded?: boolean;
  canExpand?: boolean;
  onOpen: () => void;
  onCreate?: () => void;
  onToggle?: () => void;
};

export default function MyProjectsButton({
  variant,
  projectsCount,
  expanded = false,
  canExpand = false,
  onOpen,
  onCreate,
  onToggle,
}: MyProjectsButtonProps) {
  const expandable = variant === "expandable";
  return (
    <article className={styles.myProjectsButton}>
      <SidebarIconButton
        icon="projects"
        className={styles.projectsMainButton}
        onClick={expandable ? onToggle : onOpen}
        aria-label={expandable ? (expanded ? "Collapse projects" : "Expand projects") : "My Projects"}
        aria-expanded={expandable ? expanded : undefined}
        disabled={expandable && !canExpand}
      >
        <span className={styles.labelLeft}>
          <span className={styles.span}>My Projects</span>
          {projectsCount > 0 && <span className={styles.badge}>{projectsCount}</span>}
        </span>
        {expandable && canExpand && (
          <Image className={`${styles.chevronIcon} ${expanded ? styles.chevronIconOpen : ""}`} width={12} height={12} src="/icons/chevron-down.svg" alt="" />
        )}
      </SidebarIconButton>
      <button type="button" className={`${styles.addProjectBtn} ${styles.projectsHeaderAdd}`} aria-label={createProjectLabel} onClick={onCreate}>
        <ProjectIcon kind="create" size={20} />
        <ActionTooltip label={createProjectLabel} hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
      </button>
      <button type="button" className={styles.projectOpenButton} aria-label="Open projects page" onClick={onOpen}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4h6v6M20 4 10 14M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </svg>
        <ActionTooltip label="Open projects" hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
      </button>
    </article>
  );
}
