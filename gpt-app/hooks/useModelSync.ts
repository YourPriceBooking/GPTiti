"use client";

import { getModelGroupAndItem } from "@/functions/getModelGroupAndItem";
import { isSelectableModel } from "@/config/models.config";
import { getAccountGeneration, isLogoutPending } from "@/lib/authSession";
import { composerIdentity } from "@/lib/chat/composerIdentity";
import {
  checkNewRequest, chooseChatModel, rememberChoice, resolveComposerChoice, supportsChoice,
  type ActiveChoice,
} from "@/lib/chat/modelSelection";
import type { ReasoningEffort } from "@/lib/chat/reasoning";
import { selectUser } from "@/redux/auth/selectors";
import { selectActiveChat, selectActiveChatId } from "@/redux/chat/selectors";
import { handleNewChat, isDraftId } from "@/redux/chat/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { clearDraftChoice, releaseDraftChoice, setDraftChoice } from "@/redux/model/draftChoices";
import { selectSelectedModelGroup } from "@/redux/model/selectors";
import { setSelectedModel, setSelectedModelGroup } from "@/redux/model/slice";
import { selectActiveProjectId } from "@/redux/ui/selectors";
import { store } from "@/redux/store";
import { ensureFreshCatalog, getChatCatalog, useChatCatalog } from "./useChatCatalog";

// Library targets can differ from the active chat behind the Files page.
export function useComposerSelection(
  chat: ReturnType<typeof selectActiveChat>, projectId?: string | null,
) {
  const owner = useAppSelector(selectUser)?.id;
  const generation = getAccountGeneration();
  const key = JSON.stringify([generation, owner, projectId ? "project" : "chat",
    projectId ?? composerIdentity(chat)]);
  const draft = useAppSelector(state => state.draftChoices[key]);
  const catalog = useChatCatalog();
  const choice = resolveComposerChoice(catalog, chat, projectId, draft);
  return { owner, generation, key, draft, catalog, choice };
}

export function useModelSync(busy: boolean) {
  const dispatch = useAppDispatch();
  const savedGroup = useAppSelector(selectSelectedModelGroup);
  const chat = useAppSelector(selectActiveChat);
  const activeId = useAppSelector(selectActiveChatId);
  const projectId = useAppSelector(selectActiveProjectId);
  const { owner, generation, key, draft, catalog, choice } = useComposerSelection(chat, projectId);
  const enabled = catalog.modelSwitchEnabled;
  const chatModel = !isDraftId(activeId) ? chat?.modelId : undefined;
  const lockedHistory = !!chatModel && !isSelectableModel(chatModel);
  const rollback = !enabled && !!draft?.manual;
  const selectedModel = choice.modelId;
  const selectedModelGroup = getModelGroupAndItem(selectedModel)?.group ?? savedGroup;

  function currentScope() {
    const state = store.getState();
    return !isLogoutPending() && getAccountGeneration() === generation &&
      selectUser(state)?.id === owner && selectActiveChatId(state) === activeId &&
      selectActiveProjectId(state) === projectId &&
      (!!projectId || composerIdentity(selectActiveChat(state)) === composerIdentity(chat));
  }

  function remember(pair: ActiveChoice) {
    if (busy || !currentScope() || !supportsChoice(getChatCatalog(), pair)) return false;
    dispatch(setDraftChoice({ key, choice: rememberChoice(draft, choice, pair) }));
    return true;
  }

  // Apply both fields in one draft update. selectEffort alone targets the previous model.
  function selectModelEffort(modelId: string, reasoningEffort: ReasoningEffort) {
    return enabled && getChatCatalog().status === "ready" && remember({ modelId, reasoningEffort });
  }

  function selectModel(modelId: string, onLegacyReset?: () => void) {
    const current = getChatCatalog();
    if (busy || !currentScope() || current.modelSwitchEnabled !== enabled) return;
    if (enabled) {
      const next = chooseChatModel(current, modelId, draft, choice);
      if (next) remember(next);
      return;
    }
    const match = getModelGroupAndItem(modelId);
    if (!match || rollback) return;
    dispatch(setSelectedModel(modelId));
    dispatch(setSelectedModelGroup(match.group));
    if (modelId === selectedModel) return;
    if (projectId || (!chat?.messages.length && !lockedHistory)) {
      dispatch(setDraftChoice({ key, choice: { legacyModelId: modelId, levels: {} } }));
      return;
    }
    dispatch(handleNewChat({ modelId }));
    onLegacyReset?.();
  }

  function releaseChoice() {
    if (!draft) return;
    // The project editor's next send creates a different conversation.
    if (projectId || draft.legacyModelId) dispatch(clearDraftChoice(key));
    else if (draft.manual) dispatch(releaseDraftChoice(key));
  }

  async function captureRequest() {
    const request = await checkNewRequest(catalog, choice, rollback, ensureFreshCatalog);
    return currentScope() ? request : undefined;
  }

  return {
    selectedModel, selectedModelGroup, captureRequest, releaseChoice,
    modelSwitch: {
      enabled, busy, rollback, modelId: selectedModel, effort: choice.reasoningEffort,
      blocked: rollback || (enabled && !supportsChoice(catalog, choice)),
      selectModel, selectModelEffort,
      selectEffort: (reasoningEffort: ReasoningEffort) => { remember({ modelId: selectedModel, reasoningEffort }); },
      acceptLegacy: () => {
        if (!busy && currentScope() && !getChatCatalog().modelSwitchEnabled) releaseChoice();
      },
    },
  };
}
