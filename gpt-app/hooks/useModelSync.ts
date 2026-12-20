"use client";

import { useEffect } from "react";

import { getModelGroupAndItem } from "@/functions/getModelGroupAndItem";
import { isSelectableModel } from "@/config/models.config";
import { getAccountGeneration, isLogoutPending } from "@/lib/authSession";
import { composerIdentity } from "@/lib/chat/composerIdentity";
import {
  checkNewRequest, chooseChatModel, rememberChoice, resolveChatChoice, supportsChoice,
  type ActiveChoice,
} from "@/lib/chat/modelSelection";
import type { ReasoningEffort } from "@/lib/chat/reasoning";
import { selectUser } from "@/redux/auth/selectors";
import { selectActiveChat, selectActiveChatId } from "@/redux/chat/selectors";
import { handleNewChat, isDraftId } from "@/redux/chat/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { releaseDraftChoice, setDraftChoice } from "@/redux/model/draftChoices";
import { selectSelectedModel, selectSelectedModelGroup } from "@/redux/model/selectors";
import { setSelectedModel, setSelectedModelGroup } from "@/redux/model/slice";
import { selectActiveProjectId } from "@/redux/ui/selectors";
import { store } from "@/redux/store";
import { ensureFreshCatalog, getChatCatalog, useChatCatalog } from "./useChatCatalog";

export function useModelSync(busy: boolean) {
  const dispatch = useAppDispatch();
  const savedModel = useAppSelector(selectSelectedModel);
  const savedGroup = useAppSelector(selectSelectedModelGroup);
  const chat = useAppSelector(selectActiveChat);
  const activeId = useAppSelector(selectActiveChatId);
  const projectId = useAppSelector(selectActiveProjectId);
  const owner = useAppSelector(selectUser)?.id;
  const generation = getAccountGeneration();
  const key = JSON.stringify([generation, owner, projectId ? "project" : "chat",
    projectId ?? composerIdentity(chat)]);
  const draft = useAppSelector(state => state.draftChoices[key]);
  const catalog = useChatCatalog();
  const enabled = catalog.modelSwitchEnabled;
  const chatModel = !isDraftId(activeId) ? chat?.modelId : undefined;
  const lockedHistory = !!chatModel && !isSelectableModel(chatModel);
  const confirmed = {
    modelId: (!projectId && chatModel) || savedModel,
    reasoningEffort: !projectId && chatModel ? chat?.reasoningEffort : undefined,
  };
  const choice = resolveChatChoice(catalog, confirmed, draft);
  const rollback = !enabled && !!draft?.manual;
  const selectedModel = choice.modelId;
  const selectedModelGroup = getModelGroupAndItem(selectedModel)?.group ?? savedGroup;

  // Only the legacy path synchronizes the persisted start model. Neither a
  // catalog refresh nor a history response is a user request for a new chat.
  useEffect(() => {
    if (enabled || projectId || !chatModel || chatModel === savedModel) return;
    const match = getModelGroupAndItem(chatModel);
    if (!match) return;
    dispatch(setSelectedModel(chatModel));
    dispatch(setSelectedModelGroup(match.group));
  }, [chatModel, savedModel, enabled, projectId, dispatch]);

  function currentScope() {
    const state = store.getState();
    return !isLogoutPending() && getAccountGeneration() === generation &&
      selectUser(state)?.id === owner && selectActiveChatId(state) === activeId &&
      selectActiveProjectId(state) === projectId &&
      (!!projectId || composerIdentity(selectActiveChat(state)) === composerIdentity(chat));
  }

  function remember(pair: ActiveChoice) {
    if (busy || !currentScope() || !supportsChoice(getChatCatalog(), pair)) return;
    dispatch(setDraftChoice({ key, choice: rememberChoice(draft, choice, pair) }));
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
    if (modelId === selectedModel || (!chat?.messages.length && !lockedHistory)) return;
    dispatch(handleNewChat());
    onLegacyReset?.();
  }

  function releaseChoice() {
    if (draft?.manual) dispatch(releaseDraftChoice(key));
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
      selectModel,
      selectEffort: (reasoningEffort: ReasoningEffort) => remember({ modelId: selectedModel, reasoningEffort }),
      acceptLegacy: () => {
        if (!busy && currentScope() && !getChatCatalog().modelSwitchEnabled) releaseChoice();
      },
    },
  };
}
