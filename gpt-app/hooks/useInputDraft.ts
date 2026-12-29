"use client";
import { isMaintenancePaused, subscribeMaintenance } from "@/lib/release/maintenance";
import { LIBRARY_ENABLED } from "@/lib/files/library";
import { createDraftRevision, readLibraryDraft, writeLibraryDraft, clearLibraryDraft, subscribeLibraryDraft } from "@/lib/files/libraryDraft";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { findModelCard } from "@/config/modelDiscovery";
import { getModelLimits } from "@/config/modelLimits.config";
import type { ReasoningEffort } from "@/lib/chat/reasoning";
import {
  getEstimatedTokens,
  modelSupportsEstimate,
} from "@/config/modelPricing.config";
import {
  bumpTemplateTick,
  setHasInput,
  setInputSent,
} from "@/redux/chat/slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { selectIsOverlayOpen } from "@/redux/ui/selectors";
import { selectUser } from "@/redux/auth/selectors";
import {
  clearTokenHistoryDraft,
  registerTokenHistoryDraft,
  takeTokenHistoryDraft,
} from "@/lib/tokenHistoryDraft";

export function useInputDraft(selectedModel: string, estimateEffort: ReasoningEffort | undefined) {
  const dispatch = useAppDispatch();
  const isOverlayOpen = useAppSelector(selectIsOverlayOpen);
  const ownerId = useAppSelector(selectUser)?.id;
  const pathname = usePathname();

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pendingTemplateRef = useRef<string | null>(null);
  const latestTextRef = useRef("");
  const [revision] = useState(createDraftRevision);
  useLayoutEffect(() => revision.changed, [ownerId, pathname, revision]);
  const captureDraft = useCallback(
    () => revision.capture(ownerId, pathname),
    [ownerId, pathname, revision],
  );

  const [inputCharCount, setInputCharCount] = useState(0);
  const [inputImageCount, setInputImageCount] = useState(0);

  const syncFromValue = useCallback(
    (value: string) => {
      if (latestTextRef.current !== value) revision.changed();
      latestTextRef.current = value;
      if (LIBRARY_ENABLED || isMaintenancePaused() || readLibraryDraft(ownerId, pathname).text) {
        writeLibraryDraft(ownerId, pathname, { text: value });
      }
      dispatch(setHasInput(value.trim().length > 0));
      setInputCharCount(value.length);
    },
    [dispatch,ownerId,pathname,revision],
  );

  const clipToModelLimit = useCallback(
    (text: string) => {
      const maxChars = getModelLimits(selectedModel).maxTextChars;
      return maxChars !== null && text.length > maxChars
        ? text.slice(0, maxChars)
        : text;
    },
    [selectedModel],
  );

  const applyTemplate = useCallback(
    (textarea: HTMLTextAreaElement, value: string) => {
      textarea.value = value;
      textarea.scrollTop = 0;
      textarea.focus();
      syncFromValue(value);
      dispatch(bumpTemplateTick());
    },
    [dispatch, syncFromValue],
  );

  useLayoutEffect(() => {
    if (!ownerId || LIBRARY_ENABLED) return;
    // On builds without the file library only persist a text draft if a
    // maintenance pause interrupts editing. No device file bytes are stored.
    const save = () => {
      const text = inputRef.current?.value;
      if (isMaintenancePaused() && text && text !== readLibraryDraft(ownerId, pathname).text) {
        writeLibraryDraft(ownerId, pathname, { text });
      }
    };
    return subscribeMaintenance(save);
  }, [ownerId, pathname]);

  useLayoutEffect(() => {
    if (!ownerId) return;
    const restore = () => {
      const textarea = inputRef.current;
      const saved = readLibraryDraft(ownerId,pathname);
      if (textarea && !textarea.value && saved.text) {
        textarea.value = saved.text;
        latestTextRef.current = saved.text;
        setInputCharCount(saved.text.length);
        dispatch(setHasInput(!!saved.text.trim()));
        dispatch(bumpTemplateTick());
      }
    };
    const frame = requestAnimationFrame(restore);
    const unsubscribe = subscribeLibraryDraft(restore);
    return () => { cancelAnimationFrame(frame); unsubscribe(); };
  }, [ownerId,pathname,dispatch,isOverlayOpen]);

  useLayoutEffect(() => {
    if (!ownerId) {
      clearTokenHistoryDraft();
      return;
    }
    return registerTokenHistoryDraft(() => {
      const textarea = inputRef.current;
      const text = textarea?.value ?? latestTextRef.current;
      return {
        ownerId,
        pathname,
        text,
        selectionStart: textarea?.selectionStart ?? text.length,
        selectionEnd: textarea?.selectionEnd ?? text.length,
      };
    });
  }, [ownerId, pathname]);

  useLayoutEffect(() => {
    if (!ownerId) return;
    const frame = requestAnimationFrame(() => {
      // The composer can mount after this parent effect when returning from
      // account pages. Read the ref inside the frame, not before it mounts.
      const textarea = inputRef.current;
      if (!textarea || textarea.value) return;
      const saved = takeTokenHistoryDraft(ownerId, pathname);
      if (!saved) return;
      const text = saved.text;
      textarea.value = text;
      textarea.setSelectionRange(
        Math.min(saved.selectionStart, text.length),
        Math.min(saved.selectionEnd, text.length),
      );
      syncFromValue(text);
      dispatch(bumpTemplateTick());
    });
    return () => cancelAnimationFrame(frame);
  }, [ownerId, pathname, isOverlayOpen, syncFromValue, dispatch]);

  useEffect(() => {
    if (isOverlayOpen) return;
    const pending = pendingTemplateRef.current;
    const textarea = inputRef.current;
    if (!pending || !textarea) return;
    pendingTemplateRef.current = null;
    applyTemplate(textarea, pending);
  }, [isOverlayOpen, applyTemplate]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement | null>) => {
      syncFromValue(e.target?.value ?? "");
    },
    [syncFromValue],
  );

  const insertTemplate = useCallback(
    (template: string) => {
      const clipped = clipToModelLimit(template);
      const textarea = inputRef.current;
      if (!textarea) {
        pendingTemplateRef.current = clipped;
        return;
      }
      applyTemplate(textarea, clipped);
    },
    [clipToModelLimit, applyTemplate],
  );

  const readDraftText = useCallback(
    () => inputRef.current?.value.trim() ?? "",
    [],
  );

  const resetFields = useCallback(() => {
    revision.changed();
    clearTokenHistoryDraft();
    if (LIBRARY_ENABLED || readLibraryDraft(ownerId, pathname).text) clearLibraryDraft(ownerId,pathname);
    latestTextRef.current = "";
    if (inputRef.current) inputRef.current.value = "";
    setInputCharCount(0);
    setInputImageCount(0);
    dispatch(setHasInput(false));
  }, [dispatch,ownerId,pathname,revision]);

  const consumeDraft = useCallback(() => {
    resetFields();
    dispatch(setInputSent(true));
  }, [resetFields, dispatch]);

  const clearDraft = useCallback(() => {
    resetFields();
    dispatch(bumpTemplateTick());
  }, [resetFields, dispatch]);

  const estimatedTokens = useMemo(
    () => estimateEffort ? getEstimatedTokens(selectedModel, inputCharCount, inputImageCount, estimateEffort) : null,
    [selectedModel, inputCharCount, inputImageCount, estimateEffort],
  );

  return {
    inputRef,
    inputCharCount,
    inputImageCount,
    handleChange,
    insertTemplate,
    readDraftText,
    captureDraft,
    consumeDraft,
    clearDraft,
    setInputImageCount,
    estimatedTokens,
    showEstimate: estimatedTokens !== null || (findModelCard(selectedModel)?.group === "Chat" && (inputCharCount > 0 || inputImageCount > 0)),
    estimateSupported: modelSupportsEstimate(selectedModel),
  };
}

export type InputDraft = ReturnType<typeof useInputDraft>;
