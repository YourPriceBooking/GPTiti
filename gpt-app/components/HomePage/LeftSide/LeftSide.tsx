import SidebarFrame from "./SidebarFrame";
import NavigationRail from "./NavigationRail";
import styles from "./LeftSide.module.css";
import FooterLeftSide from "./FooterLeftSide/FooterLeftSide";
import { LeftSideProps } from "@/types/types";
import SectionGptUser from "./SectionGptUser/SectionGptUser";
import SectionGptChats from "./SectionGptChats/SectionGptChats";
import SectionGptTokens from "./SectionGptTokens/SectionGptTokens";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectProjectList } from "@/redux/projects/selectors";
import { renameProject } from "@/redux/projects/slice";
import { removeProject, updateProject } from "@/redux/projects/operations";
import { selectActiveProjectId } from "@/redux/ui/selectors";
import { showErrorToast, setActiveProjectId, setAddChatsProjectId } from "@/redux/ui/slice";

export default function LeftSide({
  onNewChat,
  onNewProject,
  chatList,
  setActiveChatId,
  deleteChat,
  renameChat,
  onSelectProject,
  onNavigate,
}: LeftSideProps & { onNavigate?: () => void }) {
  const sidebar = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<"open" | "closing" | "closed" | "opening">("open");
  const isOpen = panel === "open" || panel === "opening";
  const sliding = panel === "closing" || panel === "opening";

  // Let the slide finish before unmounting the panel and its portaled menus.
  // With reduced motion there is no transition to wait for.
  useEffect(() => {
    if (!sliding) return;
    const slide = sidebar.current?.getAnimations().find(
      animation => "transitionProperty" in animation && animation.transitionProperty === "width"
    );
    let cancelled = false;
    const finish = () => {
      if (!cancelled) setPanel(isOpen ? "open" : "closed");
    };
    Promise.resolve(slide?.finished).then(finish, finish);
    return () => { cancelled = true; };
  }, [sliding, isOpen]);

  const dispatch = useAppDispatch();
  const router = useRouter();
  const projectList = useAppSelector(selectProjectList);
  const activeProjectId = useAppSelector(selectActiveProjectId);

  const handleSelectProject = (id: string) => {
    dispatch(setActiveProjectId(id));
    router.push(`/projects/${id}`);
    onSelectProject?.();
  };

  const handleDeleteProject = (id: string, deleteFiles = false, deleteChats = false) => {
    void dispatch(removeProject({ id, deleteFiles, deleteChats })).then(action => {
      if (removeProject.rejected.match(action)) dispatch(showErrorToast(action.payload ?? "Could not delete project."));
    });
    if (id === activeProjectId) {
      dispatch(setActiveProjectId(null));
      router.push("/projects");
    }
  };

  const handleRenameProject = (id: string, title: string) => {
    dispatch(renameProject({ id, title })); // optimistic local update
    dispatch(updateProject({ id, changes: { title } }));
  };

  const handleAddChatsToProject = (id: string) =>
    dispatch(setAddChatsProjectId(id));

  return (
    <SidebarFrame sidebar={sidebar} expanded={isOpen} sliding={sliding}>
      <NavigationRail
        expanded={isOpen}
        onToggle={() => setPanel(isOpen ? "closing" : "opening")}
        onNavigate={onNavigate}
      />
      <div className={styles.container} data-sidebar-scroll="panel" inert={!isOpen}>
        {panel !== "closed" && (
          <div>
            <SectionGptTokens />

            <SectionGptChats
              onNewChat={onNewChat}
              onNewProject={onNewProject}
              projectList={projectList}
              setActiveProject={handleSelectProject}
              deleteProject={handleDeleteProject}
              renameProject={handleRenameProject}
              addChatsToProject={handleAddChatsToProject}
              chatList={chatList}
              setActiveChatId={setActiveChatId}
              deleteChat={deleteChat}
              renameChat={renameChat}
            />

            <SectionGptUser />

            <FooterLeftSide />
          </div>
        )}
      </div>
    </SidebarFrame>
  );
}
