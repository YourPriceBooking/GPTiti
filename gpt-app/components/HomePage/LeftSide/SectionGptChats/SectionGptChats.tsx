"use client";

import {
  useState,
  useId,
  useRef,
  useEffect,
  useLayoutEffect,
  type CSSProperties,
} from "react";
import styles from "./SectionGptChats.module.css";
import Image from "next/image";
import ProjectIcon from "@/components/common/ProjectIcon/ProjectIcon";
import { useRouter } from "next/navigation";
import { SectionGptChatsProps } from "@/types/types";
import ChatsMenu from "../ChatsMenu/ChatsMenu";
import DeleteModalWindow from "../DeleteModalWindow/DeleteModalWindow";
import ChatActionModal, {
  type ChatAction,
  type PendingChatAction,
} from "../ConfirmModalWindow/ChatActionModal";
import ProjectPickerModal from "../ProjectPickerModal/ProjectPickerModal";
import { useChatProjectMove } from "@/hooks/useChatProjectMove";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectActiveChatId } from "@/redux/chat/selectors";
import { updateConversationPin } from "@/redux/chat/operations";
import { updateProjectPin } from "@/redux/projects/operations";
import { selectActiveProjectId } from "@/redux/ui/selectors";
import { toggleSidebarChatsList, toggleSidebarProject, toggleSidebarProjectsList } from "@/redux/ui/slice";
import MyProjectsButton from "./MyProjectsButton";
import SidebarIconButton from "./SidebarIconButton";
import { sortChatsByActivity } from "@/lib/projects/projectChatOrder";
import ProjectNewChatButton from "./ProjectNewChatButton";
import ProjectChatList from "./ProjectChatList";
import SidebarChatIndicator from "./SidebarChatIndicator";
import BranchIcon from "@/components/common/BranchIcon";
import SidebarTitle from "./SidebarTitle";
import ActionTooltip, { SIDEBAR_TOOLTIP_DELAY_MS } from "@/components/common/ActionTooltip/ActionTooltip";

const NARROW_VIEWPORT = 640;
const VIEWPORT_EDGE_GAP = 8;
const DELETE_MODAL_SHIFT = 28;
const MENU_GAP = 6;

const MENU_HEIGHT = 300;

type MenuPosition = {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
};

const menuPositionBelow = (
  trigger: HTMLElement,
  height = MENU_HEIGHT,
): MenuPosition => {
  const rect = trigger.getBoundingClientRect();
  const isNarrow = window.innerWidth <= NARROW_VIEWPORT;
  const below = rect.bottom + MENU_GAP;
  const above = rect.top - MENU_GAP - height;
  const maxTop = window.innerHeight - VIEWPORT_EDGE_GAP - height;
  const horizontal = isNarrow
    ? { right: VIEWPORT_EDGE_GAP }
    : { left: rect.left };

  if (below <= maxTop) return { top: below, ...horizontal };
  if (above >= VIEWPORT_EDGE_GAP) return { top: above, ...horizontal };

  return { top: Math.max(VIEWPORT_EDGE_GAP, maxTop), ...horizontal };
};

export default function SectionGptChats({
  onNewChat,
  onNewProject,
  projectList = [],
  setActiveProject,
  deleteProject,
  renameProject,
  addChatsToProject,
  chatList,
  setActiveChatId,
  deleteChat,
  renameChat,
}: SectionGptChatsProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const showAllProjects = useAppSelector((state) => state.ui.sidebarShowAllProjects);
  const expandedProjects = useAppSelector((state) => state.ui.expandedSidebarProjects);
  const projectListId = useId();
  const projectsCount = projectList.length;
  const hasProjects = projectsCount > 0;
  const isProjectsInteractive = hasProjects;

  const [openMenuChatId, setOpenMenuChatId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(
    null,
  );
  const [projectMenuPosition, setProjectMenuPosition] =
    useState<MenuPosition | null>(null);
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(
    null,
  );
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null,
  );
  const [chatAction, setChatAction] = useState<PendingChatAction | null>(
    null,
  );
  const [movingChatId, setMovingChatId] = useState<string | null>(null);
  const showAllChats = useAppSelector((state) => state.ui.sidebarShowAllChats);
  const { moveToProject, removeFromProject } = useChatProjectMove();
  const activeChatId = useAppSelector(selectActiveChatId);
  const activeProjectId = useAppSelector(selectActiveProjectId);

  const MAX_VISIBLE_CHATS = 5;
  const titledChats = chatList.filter((chat) => chat.title !== null);
  const sortedChats = sortChatsByActivity(titledChats, "pinnedAt");
  const pinnedProjects = projectList.filter((project) => project.pinnedAt);
  const unpinnedProjects = projectList.filter((project) => !project.pinnedAt);
  const sortedProjects = [...pinnedProjects, ...unpinnedProjects];
  const chatsCount = sortedChats.length;
  const hasChats = chatsCount > 0;
  const hasMoreChats = chatsCount > MAX_VISIBLE_CHATS;
  const listVisible = hasChats;
  const visibleChats = sortedChats;
  const hiddenChatsCount = chatsCount - MAX_VISIBLE_CHATS;
  const isHeaderInteractive = hasMoreChats;
  const headerExpanded = showAllChats;
  const chatListRef = useRef<HTMLUListElement>(null);

  // The first five chats can mix one- and two-line rows. Keep both ends of
  // the expand/collapse transition independent of the rest of the list.
  useLayoutEffect(() => {
    const list = chatListRef.current;
    const area = list?.parentElement;
    if (!list || !area || !hasMoreChats) return;
    const rows = Array.from(list.children).slice(0, MAX_VISIBLE_CHATS);
    const measure = () => {
      const height = rows[MAX_VISIBLE_CHATS - 1].getBoundingClientRect().bottom - list.getBoundingClientRect().top;
      area.style.setProperty("--preview-height", `${height}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    rows.forEach(row => observer.observe(row));
    return () => {
      observer.disconnect();
      area.style.removeProperty("--preview-height");
    };
  }, [chatList, hasMoreChats]);

  const handleYourChatsClick = () => {
    if (hasMoreChats) dispatch(toggleSidebarChatsList());
  };
  const handleOpenProjects = () => router.push("/projects");
  const handleCreateProject = () => onNewProject?.();
  const handleToggleProjects = () => {
    dispatch(toggleSidebarProjectsList());
  };
  const menuRef = useRef<HTMLDivElement | null>(null);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const editingChatTitleRef = useRef<HTMLSpanElement>(null);
  const editingProjectTitleRef = useRef<HTMLSpanElement>(null);
  // The dots buttons the open menus were launched from, so the menus can
  // follow them while the chats/projects list scrolls.
  const chatTriggerRef = useRef<HTMLElement | null>(null);
  const projectTriggerRef = useRef<HTMLElement | null>(null);

  const togglePinChat = (id: string) => {
    const chat = chatList.find((item) => item.id === id);
    if (chat) {
      void dispatch(
        updateConversationPin({ id, pinned: !Boolean(chat.pinnedAt) }),
      );
    }
  };
  const togglePinProject = (id: string) => {
    const project = projectList.find((item) => item.id === id);
    if (project) {
      void dispatch(
        updateProjectPin({ id, pinned: !Boolean(project.pinnedAt) }),
      );
    }
  };

  const deleteModalStyle = (pos: MenuPosition): CSSProperties => ({
    top: pos.top != null ? Math.max(8, Math.min(pos.top, window.innerHeight - 350)) : undefined,
    bottom: pos.bottom,
    left: pos.left != null ? Math.max(8, Math.min(pos.left + DELETE_MODAL_SHIFT, window.innerWidth - 376)) : undefined,
    right:
      pos.right != null
        ? Math.max(VIEWPORT_EDGE_GAP, pos.right - DELETE_MODAL_SHIFT)
        : undefined,
  });

  const closeMenus = () => {
    setOpenMenuChatId(null);
    setOpenMenuProjectId(null);
    setDeletingChatId(null);
    setDeletingProjectId(null);
    setChatAction(null);
  };

  const getChatProject = (chatId: string | null) => {
    const chatProject = chatList.find((chat) => chat.id === chatId)?.project;
    if (!chatProject) return undefined;
    return projectList.find((p) => p.id === chatProject.id) ?? chatProject;
  };

  const openChatAction = (action: ChatAction) => {
    if (openMenuChatId) setChatAction({ action, chatId: openMenuChatId });
    setOpenMenuChatId(null);
  };

  const confirmChatAction = () => {
    if (!chatAction) return;
    const { action, chatId } = chatAction;
    const chatProject = getChatProject(chatId);

    if (action === "move") setMovingChatId(chatId);
    if (action === "remove" && chatProject) {
      void removeFromProject(chatId, chatProject.id);
    }
    setChatAction(null);
  };

  const movingFromProject = getChatProject(movingChatId);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // The dots button toggles its own menu on click; closing it here on
      // mousedown would make that click reopen it instead of closing.
      if (target.closest("[data-menu-trigger]")) return;

      const insideAnyMenu =
        menuRef.current?.contains(target) ||
        projectMenuRef.current?.contains(target);

      if (!insideAnyMenu) closeMenus();
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const chatMenuOpen =
    openMenuChatId !== null || deletingChatId !== null || chatAction !== null;
  const projectMenuOpen =
    openMenuProjectId !== null || deletingProjectId !== null;

  useLayoutEffect(() => {
    if (!chatMenuOpen && !projectMenuOpen) return;

    const reanchor = () => {
      if (chatMenuOpen && chatTriggerRef.current) {
        setMenuPosition(
          menuPositionBelow(
            chatTriggerRef.current,
            menuRef.current?.offsetHeight,
          ),
        );
      }
      if (projectMenuOpen && projectTriggerRef.current) {
        setProjectMenuPosition(
          menuPositionBelow(
            projectTriggerRef.current,
            projectMenuRef.current?.offsetHeight,
          ),
        );
      }
    };

    reanchor();

    window.addEventListener("scroll", reanchor, true);
    window.addEventListener("resize", reanchor);
    return () => {
      window.removeEventListener("scroll", reanchor, true);
      window.removeEventListener("resize", reanchor);
    };
  }, [
    chatMenuOpen,
    projectMenuOpen,
    openMenuChatId,
    deletingChatId,
    chatAction,
    openMenuProjectId,
    deletingProjectId,
  ]);

  useEffect(() => {
    if (!renamingChatId) return;

    const el = editingChatTitleRef.current;
    if (!el) return;

    el.focus();

    const range = document.createRange();
    const selection = window.getSelection();

    range.selectNodeContents(el);
    range.collapse(false);

    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [renamingChatId]);

  useEffect(() => {
    if (!renamingProjectId) return;

    const el = editingProjectTitleRef.current;
    if (!el) return;

    el.focus();

    const range = document.createRange();
    const selection = window.getSelection();

    range.selectNodeContents(el);
    range.collapse(false);

    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [renamingProjectId]);

  return (
    <section className={styles.gptChats}>
      <SidebarIconButton icon="newChat" className={styles.gptNewChat} onClick={onNewChat}>
        <span className={styles.chatsSpan}>Start New Chat</span>
      </SidebarIconButton>

      <SidebarIconButton icon="newProject" className={styles.gptNewProject} onClick={onNewProject}>
        <span className={styles.newProjectLabel}>
          <span className={styles.newProjectTitle}>Start New Project</span>
          <span className={styles.newProjectSubtitle}>
            Group chats by task, client, or idea
          </span>
        </span>
      </SidebarIconButton>

      <MyProjectsButton
        variant="expandable"
        projectsCount={projectsCount}
        expanded={showAllProjects}
        canExpand={isProjectsInteractive}
        onOpen={handleOpenProjects}
        onCreate={handleCreateProject}
        onToggle={handleToggleProjects}
      />

      {hasProjects && showAllProjects && (
        <div
          data-sidebar-scroll="projects"
          className={`${styles.projectsScrollArea} ${styles.projectsScrollAreaScroll}`}
        >
          <ul className={styles.chatsList}>
            {sortedProjects.map((project) => {
              const expanded = Boolean(expandedProjects[project.id]);
              const chatsId = `${projectListId}-chats-${project.id}`;
              const renaming = renamingProjectId === project.id;
              const toggleProject = () => {
                closeMenus();
                dispatch(toggleSidebarProject(project.id));
              };

              return (
                <li key={project.id} className={styles.projectGroup}>
                  <div className={`${styles.chatsListItem} ${styles.projectRow} ${project.id === activeProjectId ? styles.chatsListItemActive : ""}`}>
                    <div
                      className={`${styles.projectItemContent} ${styles.projectToggle}`}
                      role={renaming ? undefined : "button"}
                      tabIndex={renaming ? -1 : 0}
                      aria-label={renaming ? undefined : `${expanded ? "Collapse" : "Expand"} ${project.title}`}
                      aria-expanded={renaming ? undefined : expanded}
                      aria-controls={renaming ? undefined : chatsId}
                      onClick={renaming ? undefined : toggleProject}
                      onKeyDown={(event) => {
                        if (renaming) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleProject();
                        }
                      }}
                    >
                      <ProjectIcon size={22} />
                      {renaming ? (
                        <span
                          ref={editingProjectTitleRef}
                          contentEditable
                          suppressContentEditableWarning
                          className={styles.chatTitle}
                          onClick={(event) => event.stopPropagation()}
                          onBlur={(event) => {
                            const nextTitle = event.currentTarget.textContent?.trim();
                            if (nextTitle && nextTitle !== project.title) renameProject?.(project.id, nextTitle);
                            setRenamingProjectId(null);
                            setOpenMenuProjectId(null);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === "Escape") {
                              event.preventDefault();
                              if (event.key === "Escape") event.currentTarget.textContent = project.title;
                              event.currentTarget.blur();
                            }
                          }}
                        >{project.title}</span>
                      ) : (
                        <SidebarTitle title={project.title} className={styles.chatTitle} />
                      )}
                    </div>
                    <div className={styles.chatRight}>
                      <ProjectNewChatButton
                        projectId={project.id}
                        projectTitle={project.title}
                        onCreated={setActiveChatId}
                      />
                      <button
                        type="button"
                        className={styles.projectOpenButton}
                        aria-label={`Open project ${project.title}`}
                        onClick={() => { closeMenus(); setActiveProject?.(project.id); }}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 4h6v6M20 4 10 14M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
                        </svg>
                        <ActionTooltip label="Open project" hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.dotsIcon} ${styles.projectMenuTrigger}`}
                        aria-label={`Actions for project ${project.title}`}
                        aria-expanded={openMenuProjectId === project.id}
                        aria-haspopup="menu"
                        data-menu-trigger
                        onClick={(event) => {
                          const wasOpen = openMenuProjectId === project.id;
                          closeMenus();
                          if (wasOpen) return;
                          projectTriggerRef.current = event.currentTarget;
                          setProjectMenuPosition(menuPositionBelow(event.currentTarget));
                          setOpenMenuProjectId(project.id);
                        }}
                      />
                      {!expanded && <SidebarChatIndicator projectId={project.id} />}
                    </div>
                  </div>
                  {expanded && (
                    <ProjectChatList
                      id={chatsId}
                      project={project}
                      chats={chatList}
                      activeChatId={activeProjectId ? null : activeChatId}
                      onOpenChat={setActiveChatId}
                      onRenameChat={renameChat}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <SidebarIconButton
        icon="chats"
        className={styles.yourChats}
        disabled={!isHeaderInteractive}
        aria-expanded={isHeaderInteractive ? headerExpanded : undefined}
        onClick={handleYourChatsClick}
      >
        <span className={styles.labelWrapper}>
          <span className={styles.labelLeft}>
            <span className={styles.span}>My Chats</span>
            {hasChats && <span className={styles.badge}>{chatsCount}</span>}
          </span>
          {isHeaderInteractive && (
            <span className={styles.chatsChevron}>
              <Image
                className={`${styles.chevronIcon} ${headerExpanded ? styles.chevronIconOpen : ""}`}
                width={15}
                height={15}
                src="/icons/chevron-down.svg"
                alt=""
              />
            </span>
          )}
        </span>
      </SidebarIconButton>

      {listVisible && (
        <div
          data-sidebar-scroll="chats"
          className={`${styles.chatsScrollArea} ${
            showAllChats && hasMoreChats ? styles.chatsScrollAreaScroll : ""
          }`}
        >
          <ul className={styles.chatsList} ref={chatListRef}>
            {visibleChats.map((chat, index) => {
              const isActive = chat.id === activeChatId && !activeProjectId;
              const chatProject = chat.project;
              const isPinned = Boolean(chat.pinnedAt);
              const project = chatProject
                ? (projectList.find((p) => p.id === chatProject.id) ??
                  chatProject)
                : undefined;
              return (
                <li
                  key={chat.id}
                  inert={!showAllChats && index >= MAX_VISIBLE_CHATS}
                  className={`${styles.chatsListItem} ${
                    isActive
                      ? styles.chatsListItemActive
                      : ""
                  }`}
                  tabIndex={0}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveChatId(chat.id)}
                >
                  <div className={styles.chatMain}>
                    {renamingChatId === chat.id ? (
                      <span
                        ref={editingChatTitleRef}
                        contentEditable
                        suppressContentEditableWarning
                        className={styles.chatTitle}
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" && event.key !== "Escape") return;
                          event.preventDefault();
                          if (event.key === "Escape") event.currentTarget.textContent = chat.title;
                          event.currentTarget.blur();
                        }}
                        onBlur={(event) => {
                          const newTitle = event.currentTarget.textContent?.trim();
                          if (newTitle && newTitle !== chat.title) renameChat(chat.id, newTitle);
                          setRenamingChatId(null);
                          setOpenMenuChatId(null);
                        }}
                      >
                        {chat.title}
                      </span>
                    ) : chat.fork ? (
                      <span className={styles.branchTitle}>
                        <BranchIcon size={14} />
                        <SidebarTitle title={chat.title ?? ""} className={styles.chatTitle} />
                      </span>
                    ) : (
                      <SidebarTitle title={chat.title ?? ""} className={styles.chatTitle} />
                    )}

                    {project && (
                      <button
                        type="button"
                        className={styles.chatProjectRow}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveProject?.(project.id);
                        }}
                      >
                        <ProjectIcon size={14} />
                        <SidebarTitle title={project.title} className={styles.chatProjectName} />
                      </button>
                    )}
                  </div>

                  <div className={styles.chatRight}>
                    <button
                      type="button"
                      className={styles.quickPinButton}
                      aria-label={isPinned ? "Unpin chat" : "Pin chat to top"}
                      onClick={(e) => {
                        e.stopPropagation();
                        closeMenus();
                        togglePinChat(chat.id);
                      }}
                    >
                      <Image
                        src={isPinned ? "/icons/unpin.svg" : "/icons/pin.svg"}
                        alt=""
                        width={14}
                        height={15}
                      />
                      <ActionTooltip label={isPinned ? "Unpin chat" : "Pin chat to top"} hoverDelayMs={SIDEBAR_TOOLTIP_DELAY_MS} />
                    </button>
                    <div className={styles.chatAction}>
                      <span
                        className={styles.dotsIcon}
                        data-menu-trigger
                        onClick={(e) => {
                          e.stopPropagation();
                          const wasOpen = openMenuChatId === chat.id;
                          closeMenus();
                          if (wasOpen) return;

                          const trigger = e.currentTarget as HTMLElement;
                          chatTriggerRef.current = trigger;
                          setMenuPosition(menuPositionBelow(trigger));
                          setOpenMenuChatId(chat.id);
                        }}
                      />
                    </div>
                    <SidebarChatIndicator chatId={chat.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {hasMoreChats && (
        <button
          type="button"
          className={styles.showMoreBtn}
          onClick={handleYourChatsClick}
          aria-label={showAllChats ? "Show fewer chats" : "Show more chats"}
        >
          {!showAllChats && (
            <span className={styles.showMoreDots}>
              {Array.from({ length: hiddenChatsCount }).map((_, i) => (
                <span key={i} className={styles.showMoreDot} />
              ))}
            </span>
          )}
          <Image
            className={`${styles.showMoreChevron} ${
              showAllChats ? styles.showMoreChevronUp : ""
            }`}
            width={15}
            height={15}
            src="/icons/chevron-down.svg"
            alt="toggle chats"
          />
        </button>
      )}

      {openMenuChatId && menuPosition && (
        <div
          ref={menuRef}
          className={styles.menuContainer}
          style={{
            top: menuPosition.top,
            bottom: menuPosition.bottom,
            left: menuPosition.left,
            right: menuPosition.right,
          }}
        >
          <ChatsMenu
            onClose={() => setOpenMenuChatId(null)}
            isPinned={Boolean(chatList.find((chat) => chat.id === openMenuChatId)?.pinnedAt)}
            onPinToggle={() => {
              togglePinChat(openMenuChatId);
              setOpenMenuChatId(null);
            }}
            showCreateProject={true}
            onCreateProject={() => setOpenMenuChatId(null)}
            projectTitle={getChatProject(openMenuChatId)?.title}
            onMoveToProject={() => openChatAction("move")}
            onArchive={() => openChatAction("archive")}
            onRemoveFromProject={() => openChatAction("remove")}
            onRenameRequest={() => {
              setRenamingChatId(openMenuChatId);
              setOpenMenuChatId(null);
            }}
            onDeleteRequest={() => {
              setDeletingChatId(openMenuChatId);
              setOpenMenuChatId(null);
            }}
          />
        </div>
      )}

      {openMenuProjectId && projectMenuPosition && (
        <div
          ref={projectMenuRef}
          className={styles.menuContainer}
          style={{
            top: projectMenuPosition.top,
            bottom: projectMenuPosition.bottom,
            left: projectMenuPosition.left,
            right: projectMenuPosition.right,
          }}
        >
          <ChatsMenu
            onClose={() => setOpenMenuProjectId(null)}
            isProject={true}
            isPinned={Boolean(projectList.find((project) => project.id === openMenuProjectId)?.pinnedAt)}
            onPinToggle={() => {
              togglePinProject(openMenuProjectId);
              setOpenMenuProjectId(null);
            }}
            onAddChats={() => {
              addChatsToProject?.(openMenuProjectId);
              setOpenMenuProjectId(null);
            }}
            onRenameRequest={() => {
              setRenamingProjectId(openMenuProjectId);
              setOpenMenuProjectId(null);
            }}
            onDeleteRequest={() => {
              setDeletingProjectId(openMenuProjectId);
              setOpenMenuProjectId(null);
            }}
          />
        </div>
      )}

      {deletingChatId && menuPosition && (
        <div
          ref={menuRef}
          className={styles.menuContainer}
          style={deleteModalStyle(menuPosition)}
        >
          <DeleteModalWindow
            onCancel={() => setDeletingChatId(null)}
            onConfirm={(deleteFiles) => {
              deleteChat(deletingChatId, deleteFiles);
              setDeletingChatId(null);
            }}
          />
        </div>
      )}

      {chatAction && menuPosition && (
        <div
          ref={menuRef}
          className={styles.menuContainer}
          style={deleteModalStyle(menuPosition)}
        >
          <ChatActionModal
            action={chatAction.action}
            onCancel={() => setChatAction(null)}
            onConfirm={confirmChatAction}
          />
        </div>
      )}

      {movingChatId && (
        <ProjectPickerModal
          projects={sortedProjects.filter(
            (project) => project.id !== movingFromProject?.id,
          )}
          onClose={() => setMovingChatId(null)}
          onConfirm={(projectId) => {
            void moveToProject(movingChatId, projectId, movingFromProject?.id);
            setMovingChatId(null);
          }}
        />
      )}

      {deletingProjectId && projectMenuPosition && (
        <div
          ref={projectMenuRef}
          className={styles.menuContainer}
          style={deleteModalStyle(projectMenuPosition)}
        >
          <DeleteModalWindow
            type="project"
            onCancel={() => setDeletingProjectId(null)}
            onConfirm={(deleteFiles, deleteChats) => {
              deleteProject?.(deletingProjectId, deleteFiles, deleteChats);
              setDeletingProjectId(null);
            }}
          />
        </div>
      )}
    </section>
  );
}
