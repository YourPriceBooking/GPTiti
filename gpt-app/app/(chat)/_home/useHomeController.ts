"use client";

import type { LibraryFile } from "@/lib/files/library";
import { LIBRARY_ENABLED } from "@/lib/files/library";
import { useRef, useEffect, useCallback, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useNewChatTransition } from "./useNewChatTransition";
import { composerIdentity, isUnsentPromotedDraft } from "@/lib/chat/composerIdentity";

import { useComposerControls } from "@/components/HomePage/RightSide/NewChatModels/ComposerControls";
import { continuationChoice } from "@/lib/chat/modelSelection";
import type { ReasoningEffort } from "@/lib/chat/reasoning";
import { ensureFreshCatalog, getChatCatalog } from "@/hooks/useChatCatalog";
import { getAccountGeneration, isLogoutPending } from "@/lib/authSession";
import { useChatStream } from "@/hooks/useChatStream";
import { useChatRestore } from "@/hooks/useChatRestore";
import { useInputDraft } from "@/hooks/useInputDraft";
import { useModelSync } from "@/hooks/useModelSync";
import { useProjectChats } from "@/hooks/useProjectChats";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  selectActiveChat,
  selectActiveChatId,
  selectActiveChatMessageCount,
  selectActiveChatMessagesStatus,
  selectSortedChatList,
  selectChatStatus,
  selectHasInput,
  selectInputSent,
  selectIsTyping,
  selectPendingTurns,
  selectTemplateTick,
} from "@/redux/chat/selectors";
import {
  addConversation,
  deleteDraftChat,
  handleNewChat,
  isDraftId,
  promoteDraft,
  renameChat,
  setActiveChatId,
} from "@/redux/chat/slice";
import {
  createConversation,
  fetchConversations,
  removeConversation,
  renameConversation,
} from "@/redux/chat/operations";
import {
  selectAccessTokenReady,
  selectIsLoggedIn,
} from "@/redux/auth/selectors";
import {
  selectFocusMode,
  selectHasFirstRequest,
  selectIsModalOpen,
  selectIsCreateProjectModalOpen,
  selectActiveProjectId,
  selectIsOverlayOpen,
  selectIsSectionVisible,
} from "@/redux/ui/selectors";
import {
  setIsModalOpen,
  setFocusMode,
  setIsSectionVisible,
  setActiveProjectId,
  setAddChatsProjectId,
  showErrorToast,
} from "@/redux/ui/slice";
import {
  fetchProjects,
  removeProject,
  updateProject,
} from "@/redux/projects/operations";
import { renameProject } from "@/redux/projects/slice";
import { selectProjectsStatus } from "@/redux/projects/selectors";

export function useHomeController() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const transitionToNewChat = useNewChatTransition();

  const sortedChatList = useAppSelector(selectSortedChatList);
  const activeChat = useAppSelector(selectActiveChat);
  const activeChatId = useAppSelector(selectActiveChatId);
  const activeChatMessageCount = useAppSelector(selectActiveChatMessageCount);
  const activeChatMessagesStatus = useAppSelector(
    selectActiveChatMessagesStatus,
  );
  const chatListStatus = useAppSelector(selectChatStatus);
  const projectsStatus = useAppSelector(selectProjectsStatus);
  const hasInput = useAppSelector(selectHasInput);
  const inputSent = useAppSelector(selectInputSent);
  const isTyping = useAppSelector(selectIsTyping);
  const pendingTurns = useAppSelector(selectPendingTurns);
  const templateTick = useAppSelector(selectTemplateTick);

  const focusMode = useAppSelector(selectFocusMode);
  const isSectionVisible = useAppSelector(selectIsSectionVisible);
  const isModalOpen = useAppSelector(selectIsModalOpen);
  const isCreateProjectModalOpen = useAppSelector(
    selectIsCreateProjectModalOpen,
  );
  const isOverlayOpen = useAppSelector(selectIsOverlayOpen);
  const hasFirstRequest = useAppSelector(selectHasFirstRequest);
  const activeProjectId = useAppSelector(selectActiveProjectId);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  const accessTokenReady = useAppSelector(selectAccessTokenReady);

  const sendCycleInFlightRef = useRef(false);
  const [sending, setSending] = useState(false);
  const setSendingLock = useCallback((locked: boolean) => {
    sendCycleInFlightRef.current = locked;
    setSending(locked);
  }, []);
  const controls = useComposerControls();
  const {
    streamBusy,
    ensureConnectionReady,
    sendMessage,
    retryLastMessage,
    cancelLastPendingMessage,
    stopResponse,
    getStopState,
    balanceNotice,
    dismissBalanceNotice,
    fileProgress,
    recoveredPreparation, resumePreparation: resumeSavedPreparation, discardPreparation, stopPreparation,
    fileWarnings,
    dismissFileWarnings,
    streamError,
    clearStreamError,
  } = useChatStream();
  const { selectedModel, modelSwitch, captureRequest, releaseChoice } =
    useModelSync(sending || streamBusy || isTyping || !!controls?.busy);
  const estimateEffort = modelSwitch.enabled ? modelSwitch.effort : "medium";
  const draft = useInputDraft(selectedModel, modelSwitch.blocked ? undefined : estimateEffort);
  const { clearDraft } = draft;
  const preserveDraftOnModelSwitch = useRef(false);

  function selectModel(model: string) {
    const preserve = !modelSwitch.enabled && preserveDraftOnModelSwitch.current;
    preserveDraftOnModelSwitch.current = false;
    const savedText = preserve ? draft.readDraftText() : null;
    modelSwitch.selectModel(model, () => {
      if (!LIBRARY_ENABLED && !preserve) clearDraft();
      if (savedText) requestAnimationFrame(() => draft.insertTemplate(savedText));
    });
  }

  const resumePreparation = useCallback(async () => {
    if (!recoveredPreparation || sendCycleInFlightRef.current) return false;
    setSendingLock(true);
    try {
      const accepted = await resumeSavedPreparation();
      if (accepted) {
        if (draft.readDraftText() === recoveredPreparation.text) draft.consumeDraft();
        router.replace(`/chats/${recoveredPreparation.conversationId}`);
      }
      return accepted;
    } finally { setSendingLock(false); }
  }, [recoveredPreparation, resumeSavedPreparation, draft, router, setSendingLock]);
  const chooseCheaperModel = useCallback(() => {
    preserveDraftOnModelSwitch.current = !modelSwitch.enabled;
    dismissBalanceNotice();
    dispatch(setIsModalOpen(true));
  }, [dismissBalanceNotice, dispatch, modelSwitch.enabled]);
  useEffect(() => {
    if (!isModalOpen) preserveDraftOnModelSwitch.current = false;
  }, [isModalOpen]);
  const { restoringActiveChat } = useChatRestore();
  const projects = useProjectChats();

  const handleStartNewChat = useCallback(() => {
    const reset = () => {
      clearStreamError();
      discardPreparation();
      clearDraft();
    };
    if (pathname === "/") {
      reset();
      dispatch(handleNewChat());
      return;
    }
    // Home creates the draft before paint. Doing it here as well would show
    // the new composer underneath the outgoing conversation's breadcrumbs.
    transitionToNewChat(() => {
      reset();
      router.push("/");
    });
  }, [clearDraft, clearStreamError, discardPreparation, dispatch, pathname, router, transitionToNewChat]);

  const handleAddChatsToProject = useCallback(
    (projectId: string) => dispatch(setAddChatsProjectId(projectId)),
    [dispatch],
  );

  const handleRenameProject = useCallback(
    (projectId: string, title: string) => {
      dispatch(renameProject({ id: projectId, title }));
      dispatch(updateProject({ id: projectId, changes: { title } }));
    },
    [dispatch],
  );

  const handleDeleteProject = useCallback(
    (projectId: string, deleteFiles = false, deleteChats = false) => {
      void dispatch(removeProject({id:projectId,deleteFiles,deleteChats})).then((action) => {
        if (removeProject.rejected.match(action)) dispatch(showErrorToast(action.payload ?? "Could not delete project."));
        if (
          removeProject.fulfilled.match(action) &&
          activeProjectId === projectId
        ) {
          dispatch(setActiveProjectId(null));
          router.push("/projects");
        }
      });
    },
    [activeProjectId, dispatch, router],
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingProjectConversationRef = useRef<{
    generation: number;
    projectId: string;
    conversationId: string;
  } | null>(null);

  const activeChatLoading =
    activeChatMessagesStatus === "idle" ||
    activeChatMessagesStatus === "loading";
  const composerKey = composerIdentity(activeChat);
  const isNewChat = !activeChatLoading && (isDraftId(activeChatId) || isUnsentPromotedDraft(activeChat));
  const showStartSection = isNewChat || activeChatMessageCount === 0;
  const isExistingChat = !!activeChat;
  const dockHidden = (isSectionVisible && focusMode) || isOverlayOpen;

  useEffect(() => {
    if (!isLoggedIn || !accessTokenReady) return;
    dispatch(fetchConversations());
    dispatch(fetchProjects());
  }, [isLoggedIn, accessTokenReady, dispatch]);

  useEffect(() => {
    dispatch(setIsSectionVisible(showStartSection));
    dispatch(setFocusMode(false));
  }, [composerKey, showStartSection, dispatch]);

  useEffect(() => {
    if (isNewChat || restoringActiveChat || activeChatMessageCount === 0) return;
    // Position the conversation immediately on load and message delivery.
    messagesEndRef.current?.scrollIntoView({ behavior: "instant", block: "end" });
  }, [activeChatId, activeChatMessageCount, restoringActiveChat, isNewChat]);

  const ensureConversationId = useCallback(
    async (draftText: string, modelId: string): Promise<string | null> => {
      if (!activeChatId) return null;
      if (!isDraftId(activeChatId)) return activeChatId;

      const generation = getAccountGeneration();
      try {
        const conv = await dispatch(
          createConversation({
            modelId,
            title: draftText.slice(0, 60) || undefined,
          }),
        ).unwrap();
        if (generation !== getAccountGeneration() || isLogoutPending()) return null;
        dispatch(
          promoteDraft({
            draftId: activeChatId,
            realId: conv._id,
            title: conv.title ?? (draftText || null),
            modelId: conv.modelId ?? modelId,
            reasoningEffort: conv.reasoningEffort,
          }),
        );
        return conv._id;
      } catch {
        return null;
      }
    },
    [dispatch, activeChatId],
  );

  const continueReading = useCallback(async (continueReadingId: string, modelId: string, reasoningEffort?: ReasoningEffort) => {
    if (!activeChatId || isDraftId(activeChatId) || sendCycleInFlightRef.current) return;
    setSendingLock(true);
    try {
      const generation = getAccountGeneration();
      const enabled = getChatCatalog().modelSwitchEnabled;
      if (enabled) {
        const catalog = await ensureFreshCatalog();
        if (catalog.status !== "ready" || !catalog.modelSwitchEnabled) return;
      }
      if (isLogoutPending() || generation !== getAccountGeneration()) return;
      await sendMessage({ conversationId: activeChatId, continueReadingId,
        ...continuationChoice({ modelId, reasoningEffort }, enabled),
        text: "Continue reading", imageUrls: [], imageFiles: [] });
    } finally {
      setSendingLock(false);
    }
  }, [activeChatId, sendMessage, setSendingLock]);

  const handleSendClick = useCallback(
    async (
      _hasFirstRequest: boolean,
      imageUrls: string[] = [],
      imageFiles: File[] = [],
      libraryFiles: LibraryFile[] = [],
    ) => {
      if (sendCycleInFlightRef.current) return false;
      setSendingLock(true);

      try {
        const text = draft.readDraftText();
        if (!text && imageUrls.length === 0 && imageFiles.length === 0 && libraryFiles.length === 0) return false;

        const request = await captureRequest();
        if (!request) return false;
        const conversationId = await ensureConversationId(text, request.modelId);
        if (!conversationId) return false;

        const accepted = await sendMessage({
          conversationId,
          ...request,
          text,
          imageUrls,
          imageFiles,
          libraryFiles,
        });
        if (accepted) {
          releaseChoice();
          draft.consumeDraft();
          router.replace(`/chats/${conversationId}`);
        }
        return accepted;
      } finally {
        setSendingLock(false);
      }
    },
    [draft, ensureConversationId, router, captureRequest, releaseChoice, sendMessage, setSendingLock],
  );

  const handleProjectSend = useCallback(
    async (imageUrls: string[] = [], imageFiles: File[] = [], libraryFiles: LibraryFile[] = []) => {
      if (sendCycleInFlightRef.current) return false;
      setSendingLock(true);

      try {
        if (!activeProjectId) return false;
        const generation = getAccountGeneration();
        const text = draft.readDraftText();
        if (!text && imageUrls.length === 0 && imageFiles.length === 0 && libraryFiles.length === 0) return false;

        const request = await captureRequest();
        if (!request || !(await ensureConnectionReady()) ||
          generation !== getAccountGeneration() || isLogoutPending()) return false;

        let conversationId =
          pendingProjectConversationRef.current?.projectId === activeProjectId &&
          pendingProjectConversationRef.current.generation === generation
            ? pendingProjectConversationRef.current.conversationId
            : null;

        if (!conversationId) {
          let conv;
          try {
            conv = await dispatch(
              createConversation({
                modelId: request.modelId,
                title: text.slice(0, 60) || undefined,
              }),
            ).unwrap();
          } catch {
            return false;
          }

          if (generation !== getAccountGeneration() || isLogoutPending()) return false;
          conversationId = conv._id;
          pendingProjectConversationRef.current = {
            generation,
            projectId: activeProjectId,
            conversationId,
          };

          dispatch(
            addConversation({
              id: conversationId,
              title: conv.title ?? (text || null),
              modelId: conv.modelId ?? request.modelId,
              reasoningEffort: conv.reasoningEffort,
            }),
          );

          projects.linkConversations(activeProjectId, [conversationId]);
        }

        const accepted = await sendMessage({
          conversationId,
          ...request,
          text,
          imageUrls,
          imageFiles,
          libraryFiles,
        });
        if (accepted) {
          pendingProjectConversationRef.current = null;
          releaseChoice();
          draft.consumeDraft();
          dispatch(setActiveProjectId(null));
          router.replace(`/chats/${conversationId}`);
        }
        return accepted;
      } finally {
        setSendingLock(false);
      }
    },
    [
      dispatch,
      activeProjectId,
      ensureConnectionReady,
      captureRequest, releaseChoice, setSendingLock,
      draft,
      projects,
      router,
      sendMessage,
    ],
  );

  const handleSelectChat = useCallback(
    (id: string) => {
      dispatch(setActiveProjectId(null));
      dispatch(setActiveChatId(id));
      router.push(`/chats/${id}`);
    },
    [dispatch, router],
  );

  const handleRetryStream = useCallback(async () => {
    if (!activeChatId) return false;
    const previous = Object.values(pendingTurns).reverse().find(turn =>
      turn.conversationId === activeChatId && (turn.status === "delivery_unknown" || turn.status === "failed"));
    const accepted = await retryLastMessage(activeChatId);
    if (accepted && previous?.status === "delivery_unknown" && previous.message === draft.readDraftText()) {
      releaseChoice();
      draft.consumeDraft();
    }
    return accepted;
  }, [activeChatId, pendingTurns, draft, releaseChoice, retryLastMessage]);

  const handleStopResponse = useCallback(() => {
    if (activeChatId) void stopResponse(activeChatId);
  }, [activeChatId, stopResponse]);

  const handleCancelPendingMessage = useCallback(() => {
    if (!activeChatId) return;
    cancelLastPendingMessage(activeChatId);
  }, [activeChatId, cancelLastPendingMessage]);

  const handleDeleteChat = useCallback(
    (id: string, deleteFiles = false) => {
      if (isDraftId(id)) dispatch(deleteDraftChat(id));
      else void dispatch(removeConversation({ id, deleteFiles })).then(action => {
        if (removeConversation.rejected.match(action)) dispatch(showErrorToast(action.payload ?? "Could not delete this chat."));
      });
      if (id === activeChatId) router.push("/");
    },
    [activeChatId, dispatch, router],
  );

  const handleRenameChat = useCallback(
    (chatId: string, newTitle: string) => {
      if (isDraftId(chatId)) dispatch(renameChat({ chatId, newTitle }));
      else void dispatch(renameConversation({ id: chatId, title: newTitle }));
    },
    [dispatch],
  );

  return {
    dispatch,
    // data / selectors
    activeChat,
    activeProject: projects.activeProject,
    projectList: projects.projectList,
    addChatsProject: projects.addChatsProject,
    addChatsProjectId: projects.addChatsProjectId,
    availableChatsForProject: projects.availableChatsForProject,
    projectChats: projects.projectChats,
    sortedChatList,
    selectedModel,
    modelSwitch: { ...modelSwitch, textLength: draft.inputCharCount, imageCount: draft.inputImageCount },
    // роутинг: чи вже є дані, щоб вирішити, показувати "not found"
    chatsLoaded: chatListStatus === "loaded",
    projectsLoaded: projectsStatus === "loaded",
    // ui flags
    isModalOpen,
    isCreateProjectModalOpen,
    isOverlayOpen,
    isSectionVisible,
    focusMode,
    inputSent,
    hasInput,
    hasFirstRequest,
    isTyping,
    templateTick,
    restoringActiveChat,
    sendDisabled: !isLoggedIn || !accessTokenReady || restoringActiveChat,
    isNewChat,
    isExistingChat,
    dockHidden,
    // errors
    chooseCheaperModel,
    balanceNotice,
    dismissBalanceNotice,
    fileProgress,
    recoveredPreparation, resumePreparation, discardPreparation, stopPreparation,
    fileWarnings,
    dismissFileWarnings,
    streamError,
    clearStreamError,
    // estimate
    showEstimate: draft.showEstimate,
    estimateSupported: draft.estimateSupported,
    estimatedTokens: draft.estimatedTokens,
    // refs
    inputRef: draft.inputRef,
    messagesEndRef,
    scrollContainerRef,
    // setters
    setInputImageCount: draft.setInputImageCount,
    // handlers
    handleChange: draft.handleChange,
    handleStartNewChat,
    handleAddChatsToProject,
    handleRenameProject,
    handleDeleteProject,
    insertTemplate: draft.insertTemplate,
    handleSelectModel: selectModel,
    handleSelectChat,
    handleDeleteChat,
    handleRenameChat,
    handleSendClick,
    continueReading,
    handleRetryStream,
    handleCancelPendingMessage,
    handleStopResponse,
    stopState: getStopState(activeChatId),
    handleProjectSend,
    handleRemoveChatFromProject: projects.unlinkConversation,
    linkConversations: projects.linkConversations,
  };
}

export type HomeController = ReturnType<typeof useHomeController>;
