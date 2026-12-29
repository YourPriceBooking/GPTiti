"use client";

import {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";

import { isMaintenancePaused, maintenanceEpoch } from "@/lib/release/maintenance";
import { useMaintenance } from "@/lib/release/useMaintenance";
import { useLibraryDraft } from "@/hooks/useLibraryDraft";
import { LIBRARY_ENABLED, libraryInput, type LibraryFile } from "@/lib/files/library";
import LibraryPicker from "@/components/Files/LibraryPicker";
import { attachLibraryFiles, readLibraryDraft } from "@/lib/files/libraryDraft";
import AddSomethingToInput from "../AddSomethingToInput/AddSomethingToInput";
import LoginModal from "@/components/HomePage/common/LoginModal/LoginModal";
import ErrorPatchImgModal, {
  LimitKind,
} from "@/components/HomePage/common/ErrorPatchImgModal/ErrorPatchImgModal";
import ImageEditorModal from "@/components/HomePage/common/ImageEditorModal/ImageEditorModal";

import { useAppSelector } from "@/redux/hooks";
import { selectIsLoggedIn, selectUser } from "@/redux/auth/selectors";
import { selectActiveChatId } from "@/redux/chat/selectors";
import { selectActiveProjectId } from "@/redux/ui/selectors";
import { findModelCard } from "@/config/modelDiscovery";
import ComposerModelPicker from "../NewChatModels/ComposerModelPicker";
import { useRegisterComposer } from "../NewChatModels/ComposerControls";
import { useChatCatalog } from "@/hooks/useChatCatalog";
import { useDictation } from "@/hooks/useDictation";
import {
  MAX_DICTATION_MS,
  insertDictation,
  type DraftSelection,
} from "@/lib/dictation/protocol";
import { DictationStopIcon, DictationWaveform } from "./DictationVisuals";

import { getModelLimits } from "@/config/modelLimits.config";
import { isSelectableModel } from "@/config/models.config";
import { inputKind, validateTextBytes } from "@/lib/files/input";

import { useFileLimits } from "@/hooks/useFileLimits";
import { useModelSwitch } from "@/hooks/useModelSwitch";
import { chatLocale } from "@/lib/chat/reasoning";
import { isFileDrag, droppedFiles } from "@/lib/files/drop";
import { pastedFiles } from "@/lib/files/paste";
import { validateServerFiles } from "@/lib/files/limits";

import { bindHoverTooltip, TOOLTIP_OPEN_DELAY_MS } from "@/components/common/ActionTooltip/hoverTooltip";
import { watchTooltipPosition } from "../watchTooltipPosition";
import styles from "./InputBar.module.css";

const MB = 1024 * 1024;

function InputTooltip({ children, openDelayMs = 0 }: { children: React.ReactNode; openDelayMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const button = ref.current?.closest("button");
    if (button) return bindHoverTooltip(button, setOpen, openDelayMs);
  }, [openDelayMs]);
  useLayoutEffect(() => {
    const tooltip = ref.current;
    const button = tooltip?.closest("button");
    if (!open || !tooltip || !button) return;
    const inputBar = button.closest<HTMLElement>("[data-input-bar]") ?? undefined;
    return watchTooltipPosition(button, tooltip, "bottom", 4, inputBar);
  }, [open]);
  return (
    <span ref={ref} className={styles.inputTooltip} data-input-tooltip data-open={open || undefined} role="tooltip">
      {children}
    </span>
  );
}

const formatFileSize = (bytes: number) => {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const fileExtension = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toUpperCase() : "FILE";
};

export default function InputBar({
  hasInput,
  discovery = false,
  onOpenModelPicker,
  onSelectModel,
  onChange,
  onSend,
  inputRef,
  onHideSection,
  templateTick,
  setHasFirstRequest,
  hasFirstRequest,
  selectedModel,
  onImagesChange,
  placeholder = "Ask anything...",
  variant = "default",
  isAiResponding = false,
  onStop,
  stopState = null,
  sendDisabled = false,
}: {
  hasInput: boolean;
  discovery?: boolean;
  onOpenModelPicker?: () => void;
  onSelectModel?: (id: string) => void;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onSend: (
    message: string,
    imageUrls?: string[],
    imageFiles?: File[],
    libraryFiles?: LibraryFile[],
  ) => Promise<boolean>;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onHideSection: () => void;
  templateTick: number;
  setHasFirstRequest: React.Dispatch<React.SetStateAction<boolean>>;
  hasFirstRequest: boolean;
  selectedModel: string;
  onImagesChange?: (count: number) => void;
  placeholder?: string;
  variant?: "default" | "project";
  isAiResponding?: boolean;
  onStop?: () => void;
  stopState?: "ready" | "stopping" | null;
  sendDisabled?: boolean;
}) {
  const paused = useMaintenance();
  const library = useLibraryDraft();
  const savedFiles = useMemo(() => LIBRARY_ENABLED ? library.draft.files : [], [library.draft.files]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const isLoggedIn = useAppSelector(selectIsLoggedIn);
  // Guests must be able to reach the sign-in gate without a ready chat/session.
  const chatPreparing = isLoggedIn && sendDisabled;
  const userId = useAppSelector(selectUser)?.id;
  const fileLimits = useFileLimits(selectedModel, isLoggedIn ? userId : undefined);
  const activeChatId = useAppSelector(selectActiveChatId);
  const activeProjectId = useAppSelector(selectActiveProjectId);
  const dictationScope = `${activeChatId ?? "new"}:${activeProjectId ?? "none"}`;
  const dictation = useDictation(dictationScope, isLoggedIn);
  const { cancel: cancelRecording } = dictation;
  const voiceBusy = !["idle", "error"].includes(dictation.phase);
  const waveVisible = ["recording", "stopping", "transcribing"].includes(
    dictation.phase,
  );
  const draftSelectionRef = useRef<DraftSelection | null>(null);
  const voiceActionRef = useRef({ token: 0, busy: false });
  const finishVoiceRef = useRef<(action: "edit" | "send") => Promise<void>>(
    async () => {},
  );
  const [clock, setClock] = useState({ startedAt: 0, seconds: 0 });
  const [voiceNotice, setVoiceNotice] = useState<{
    scope: string;
    message: string;
  } | null>(null);
  const elapsedSeconds =
    clock.startedAt === dictation.startedAt ? clock.seconds : 0;

  const cancelDictation = useCallback(() => {
    voiceActionRef.current = {
      token: voiceActionRef.current.token + 1,
      busy: false,
    };
    draftSelectionRef.current = null;
    setVoiceNotice(null);
    cancelRecording();
  }, [cancelRecording]);

  useLayoutEffect(() => {
    draftSelectionRef.current = null;
    voiceActionRef.current = {
      token: voiceActionRef.current.token + 1,
      busy: false,
    };
  }, [dictationScope, isLoggedIn]);

  useEffect(() => {
    const startedAt = dictation.startedAt;
    if (!startedAt || dictation.phase !== "recording") return;
    const timer = setInterval(() => {
      const duration = Date.now() - startedAt;
      setClock({ startedAt, seconds: Math.floor(duration / 1000) });
      if (duration >= MAX_DICTATION_MS) void finishVoiceRef.current("edit");
    }, 500);
    return () => clearInterval(timer);
  }, [dictation.startedAt, dictation.phase]);

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancelDictation();
    };
    if (!voiceBusy) return;
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [voiceBusy, cancelDictation]);

  const addButtonRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const leftControlsRef = useRef<HTMLDivElement | null>(null);
  const rightControlsRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);

  const [isMultiline, setIsMultiline] = useState(false);
  const [showAddInput, setShowAddInput] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isLimitErrorOpen, setIsLimitErrorOpen] = useState(false);
  const [limitErrorKind, setLimitErrorKind] =
    useState<LimitKind>("imagesNotSupported");
  const [localImages, setLocalImages] = useState<{id:string;url:string;file:File}[]>([]);
  const [localFiles, setLocalFiles] = useState<{id:string;file:File}[]>([]);
  const images = LIBRARY_ENABLED ? library.draft.local.images : localImages;
  const files = LIBRARY_ENABLED ? library.draft.local.files : localFiles;
  const setImages: React.Dispatch<React.SetStateAction<typeof localImages>> = action => {
    if (!LIBRARY_ENABLED) { setLocalImages(action); return; }
    const current = readLibraryDraft(library.owner,library.path).local;
    library.update({local:{...current,images:typeof action === 'function' ? action(current.images) : action}});
  };
  const setFiles: React.Dispatch<React.SetStateAction<typeof localFiles>> = action => {
    if (!LIBRARY_ENABLED) { setLocalFiles(action); return; }
    const current = readLibraryDraft(library.owner,library.path).local;
    library.update({local:{...current,files:typeof action === 'function' ? action(current.files) : action}});
  };
  const [isSending, setIsSending] = useState(false);
  const isSendingRef = useRef(false);
  const preparingRef = useRef(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);
  useEffect(() => {
    const reset = () => { dragDepth.current = 0; setDragActive(false); };
    const protect = (event: DragEvent) => {
      if (!isFileDrag(event.dataTransfer)) return;
      event.preventDefault();
      if (event.type === 'drop') reset();
      else if (!(event.target instanceof Element && event.target.closest('[data-input-bar]')) && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') reset(); };
    window.addEventListener('dragover', protect);
    window.addEventListener('drop', protect);
    window.addEventListener('dragend', reset);
    window.addEventListener('blur', reset);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('dragover', protect); window.removeEventListener('drop', protect);
      window.removeEventListener('dragend', reset); window.removeEventListener('blur', reset);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [editingImage, setEditingImage] = useState<{
    id: string;
    url: string;
    file: File;
  } | null>(null);

  const limits = useMemo(() => getModelLimits(selectedModel), [selectedModel]);
  const catalog = useChatCatalog();
  const choice = useModelSwitch();
  const uk = chatLocale() === "uk";
  const listed = catalog.ids.includes(selectedModel);
  const isUnavailable = !choice.enabled && (!isSelectableModel(selectedModel) || (catalog.status === "ready" && !listed));
  const textTooLong = limits.maxTextChars !== null && choice.textLength > limits.maxTextChars;
  const incompatibleFile = fileLimits.status === "ready" && validateServerFiles(
    [...images.map(item => item.file), ...files.map(item => item.file), ...savedFiles.map(libraryInput)],
    fileLimits.limits,
  );
  // Guests always reach the normal login gate, even while the public catalog loads.
  const catalogPending = isLoggedIn && !isUnavailable && !listed;
  const dictateButtonRef = useRegisterComposer(voiceBusy || isSending || isPreparing || isAiResponding);
  const modelCard = findModelCard(selectedModel);
  const modelAccent = modelCard?.accent;

  const openLimitError = (kind: LimitKind) => {
    setLimitErrorKind(kind);
    setIsLimitErrorOpen(true);
  };

  const resizeTextarea = () => {
    const textarea = inputRef.current;
    if (!textarea) return;

    const MAX_HEIGHT = 240;

    textarea.style.height = "0px";
    const full = textarea.scrollHeight;
    textarea.style.height = `${Math.min(full, MAX_HEIGHT)}px`;
    textarea.style.overflowY = full > MAX_HEIGHT ? "auto" : "hidden";
  };

  const fitsSingleLine = () => {
    const textarea = inputRef.current;
    const body = bodyRef.current;
    const left = leftControlsRef.current;
    const right = rightControlsRef.current;
    const measure = measureRef.current;
    if (!textarea || !body || !left || !right || !measure) return true;

    const value = textarea.value;
    if (!value) return true;
    if (value.includes("\n")) return false;

    const taStyle = getComputedStyle(textarea);
    measure.style.fontFamily = taStyle.fontFamily;
    measure.style.fontSize = taStyle.fontSize;
    measure.style.fontWeight = taStyle.fontWeight;
    measure.style.fontStyle = taStyle.fontStyle;
    measure.style.letterSpacing = taStyle.letterSpacing;
    measure.textContent = value;

    const bodyStyle = getComputedStyle(body);
    const available =
      body.clientWidth -
      parseFloat(bodyStyle.paddingLeft) -
      parseFloat(bodyStyle.paddingRight) -
      left.offsetWidth -
      right.offsetWidth -
      2 * (parseFloat(bodyStyle.columnGap) || 0);

    return measure.getBoundingClientRect().width <= available - 2;
  };

  const syncComposer = () => {
    setIsMultiline(!fitsSingleLine());
    resizeTextarea();
  };

  useLayoutEffect(() => {
    syncComposer();

    requestAnimationFrame(() => {
      syncComposer();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateTick]);

  // In the compact row the send button can narrow a pasted draft after onChange.
  const compactSendVisible = choice.enabled && hasInput;
  useLayoutEffect(() => {
    resizeTextarea();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMultiline, waveVisible, compactSendVisible]);

  useEffect(() => {
    const onWindowResize = () => syncComposer();
    window.addEventListener("resize", onWindowResize);
    return () => window.removeEventListener("resize", onWindowResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node) && !addButtonRef.current?.contains(e.target as Node)) {
        setShowAddInput(false);
      }
    };
    if (showAddInput) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAddInput]);

  useEffect(() => {
    onImagesChange?.(images.length + savedFiles.filter(f => f.mimetype.startsWith("image/")).length);
  }, [images.length, savedFiles, onImagesChange]);

  useLayoutEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) return;
    if (!textarea.value) textarea.value = readLibraryDraft(library.owner,library.path).text;
    onChange({
      target: textarea,
    } as React.ChangeEvent<HTMLTextAreaElement>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if ((isSendingRef.current && !paused) || voiceBusy) return;
    setVoiceNotice(null);
    setAttachmentError(null);
    onChange(e);
    syncComposer();
  };

  const addAttachments = async (incoming: File[], imagesOnly = false) => {
    if (isMaintenancePaused() || isSendingRef.current || preparingRef.current || voiceBusy || !incoming.length) return;
    if (!isLoggedIn) { setIsLoginOpen(true); return; }
    if (isUnavailable) return;
    setAttachmentError(null);
    const existing = [...images.map(image => image.file), ...files.map(item => item.file), ...savedFiles.map(libraryInput)];
    const error = imagesOnly && incoming.some(file => inputKind(file) !== "image")
      ? "Choose PNG, JPG or WEBP images. Use Add files for documents, text and code."
      : validateServerFiles([...existing, ...incoming], fileLimits.limits);
    if (error) { setAttachmentError(error); return; }
    preparingRef.current = true;
    setIsPreparing(true);
    try {
      for (const file of incoming.filter(file => inputKind(file) === "text")) {
        const invalid = validateTextBytes(await file.arrayBuffer());
        if (invalid) { setAttachmentError(`${file.name}: ${invalid}`); return; }
      }
      // Preserve scan pixels and file identity for OCR and retrying uploaded IDs.
      const processed = incoming;
      const invalid = validateServerFiles([...existing, ...processed], fileLimits.limits);
      if (invalid) { setAttachmentError(invalid); return; }
      const newImages = processed.filter(file => inputKind(file) === "image").map(file => ({
        id: crypto.randomUUID(), url: URL.createObjectURL(file), file,
      }));
      const newFiles = processed.filter(file => inputKind(file) !== "image").map(file => ({ id: crypto.randomUUID(), file }));
      setImages(prev => [...prev, ...newImages]);
      setFiles(prev => [...prev, ...newFiles]);
    } catch {
      setAttachmentError("Could not read the selected files. Please select them again.");
    } finally {
      preparingRef.current = false;
      setIsPreparing(false);
    }
  };
  const addImageFiles = (incoming: File[]) => addAttachments(incoming, true);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isSendingRef.current && !paused) {
      e.preventDefault();
      return;
    }
    try {
      const incoming = pastedFiles(e.clipboardData);
      if (incoming) {
        e.preventDefault();
        void addAttachments(incoming);
        return;
      }
    } catch (error) {
      e.preventDefault();
      setAttachmentError(error instanceof Error ? error.message : "Could not read the clipboard files. Try Add files.");
      return;
    }

    if (limits.maxTextChars !== null) {
      const pastedText = e.clipboardData.getData("text") ?? "";
      if (pastedText.length === 0) return;

      const ta = inputRef.current;
      if (!ta) return;
      const selStart = ta.selectionStart ?? ta.value.length;
      const selEnd = ta.selectionEnd ?? selStart;
      const selectionLen = Math.max(0, selEnd - selStart);
      const projectedLen = ta.value.length - selectionLen + pastedText.length;

      if (projectedLen > limits.maxTextChars) {
        openLimitError("textLength");
      }
    }
  };

  const removeImage = (id: string) => {
    if (isSendingRef.current) return;
    setAttachmentError(null);
    const image = images.find((img) => img.id === id);
    if (image) URL.revokeObjectURL(image.url);

    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleEditedImage = (file: File, url: string) => {
    if (isSendingRef.current) {
      URL.revokeObjectURL(url);
      return;
    }
    const editedId = editingImage?.id;
    if (!editedId) return;

    setImages((prev) =>
      prev.map((img) => {
        if (img.id !== editedId) return img;
        URL.revokeObjectURL(img.url);
        return { ...img, url, file };
      }),
    );
    setEditingImage(null);
  };

  const handleImageSelect = (files: File[]) => {
    if (isSendingRef.current) return;
    setShowAddInput(false);
    void addImageFiles(files);
  };

  const handleFileSelect = (selected: File[]) => {
    if (isSendingRef.current) return;
    setShowAddInput(false);
    void addAttachments(selected);
  };

  const removeFile = (id: string) => {
    if (isSendingRef.current) return;
    setAttachmentError(null);
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSend = async () => {
    if (isMaintenancePaused() || isUnavailable || choice.blocked || catalogPending || chatPreparing || isSendingRef.current || preparingRef.current || isAiResponding)
      return;
    const textarea = inputRef.current;
    if (textarea) {
      const message = textarea.value;
      const hasContent =
        message.trim() !== "" || images.length > 0 || files.length > 0 || savedFiles.length > 0;
      if (hasContent) {
        if (!isLoggedIn) {
          setIsLoginOpen(true);
          return;
        }
        if (
          limits.maxTextChars !== null &&
          message.length > limits.maxTextChars
        ) {
          openLimitError("textLength");
          return;
        }
        const attachmentFiles = [...images.map(image => image.file), ...files.map(item => item.file)];
        const invalid = validateServerFiles([...attachmentFiles,...savedFiles.map(libraryInput)], fileLimits.limits);
        if (invalid) { setAttachmentError(invalid); return; }
        if ((files.length || savedFiles.length) && !message.trim()) {
          setAttachmentError("Add a message describing what to do with these files.");
          return;
        }
        setAttachmentError(null);
        isSendingRef.current = true;
        setIsSending(true);
        setShowAddInput(false);
        setEditingImage(null);
        try {
          const accepted = await onSend(
            message,
            images.map((img) => img.url),
            attachmentFiles, // Legacy onSend argument carries all upload types through V2.
            savedFiles,
          );
          // The controller only consumes the submitted revision. Writing an
          // empty draft here again can erase edits made while the ACK was in flight.
          if (!accepted) return;
          images.forEach((image) => URL.revokeObjectURL(image.url));
          if (inputRef.current !== textarea) return;
          if (!LIBRARY_ENABLED) {
            setLocalImages([]);
            setLocalFiles([]);
          }
          onHideSection();
          if (!hasFirstRequest) setHasFirstRequest(true);
          setIsMultiline(false);
          resizeTextarea();
        } catch {
          setVoiceNotice({
            scope: dictationScope,
            message:
              "Could not send your message. Your text is kept here — try again.",
          });
        } finally {
          isSendingRef.current = false;
          setIsSending(false);
        }
      }
    }
  };

  const startDictation = () => {
    if (
      isMaintenancePaused() ||
      isSendingRef.current ||
      voiceBusy ||
      dictation.recording ||
      isUnavailable ||
      isAiResponding
    )
      return;
    if (!isLoggedIn) {
      setIsLoginOpen(true);
      return;
    }
    const textarea = inputRef.current;
    if (!textarea) return;
    draftSelectionRef.current = {
      text: textarea.value,
      start: textarea.selectionStart ?? textarea.value.length,
      end: textarea.selectionEnd ?? textarea.value.length,
    };
    setShowAddInput(false);
    setVoiceNotice(null);
    void dictation.start();
  };

  const finishDictation = async (action: "edit" | "send") => {
    if (
      voiceActionRef.current.busy ||
      (action === "send" && (isMaintenancePaused() || chatPreparing || isAiResponding))
    )
      return;
    const textarea = inputRef.current;
    if (!textarea) return;
    const epoch = maintenanceEpoch();
    const token = voiceActionRef.current.token + 1;
    voiceActionRef.current = { token, busy: true };
    try {
      const transcript = await dictation.finish();
      if (
        !transcript ||
        voiceActionRef.current.token !== token ||
        inputRef.current !== textarea ||
        !textarea.isConnected
      )
        return;
      const saved = draftSelectionRef.current;
      const selection =
        saved?.text === textarea.value
          ? saved
          : {
              text: textarea.value,
              start: textarea.selectionStart ?? textarea.value.length,
              end: textarea.selectionEnd ?? textarea.value.length,
            };
      const result = insertDictation(selection, transcript);
      textarea.value = result.text;
      onChange({ target: textarea } as React.ChangeEvent<HTMLTextAreaElement>);
      syncComposer();
      const tooLong =
        limits.maxTextChars !== null &&
        result.text.length > limits.maxTextChars;
      if (tooLong) {
        setVoiceNotice({
          scope: dictationScope,
          message:
            "Your transcript exceeds this model's text limit. Shorten it before sending.",
        });
        openLimitError("textLength");
      }
      if (action === "send" && !tooLong && epoch === maintenanceEpoch() && !isMaintenancePaused()) await handleSend();
      else
        requestAnimationFrame(() => {
          if (!textarea.isConnected) return;
          textarea.focus();
          textarea.setSelectionRange(result.caret, result.caret);
          syncComposer();
        });
    } finally {
      if (voiceActionRef.current.token === token)
        voiceActionRef.current.busy = false;
    }
  };

  useLayoutEffect(() => {
    finishVoiceRef.current = finishDictation;
  });

  const saveRecording = () => {
    const audio = dictation.recording?.audio;
    if (!audio) return;
    const extension = audio.type.includes("mp4")
      ? "m4a"
      : audio.type.includes("ogg")
        ? "ogg"
        : "webm";
    const url = URL.createObjectURL(audio);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GPTiTi-dictation.${extension}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!voiceBusy) void handleSend();
    }
  };

  return (
    <div
      className={`${styles.inputContainer} ${discovery ? styles.discovery : ""} ${
        isMultiline && !waveVisible ? styles.multiline : ""
      } ${variant === "project" ? styles.project : ""} ${waveVisible ? styles.dictating : ""}`}
      onDragEnter={event => {
        if (!isFileDrag(event.dataTransfer)) return;
        event.preventDefault();
        if (isMaintenancePaused()) return;
        dragDepth.current++;
        setDragActive(true);
      }}
      onDragLeave={event => {
        if (!isFileDrag(event.dataTransfer)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDragActive(false);
      }}
      onDragOver={event => {
        if (!isFileDrag(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = paused || isSendingRef.current || preparingRef.current || voiceBusy || isUnavailable ? 'none' : 'copy';
      }}
      onDrop={event => {
        if (!isFileDrag(event.dataTransfer)) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragActive(false);
        if (isMaintenancePaused() || isSendingRef.current || preparingRef.current || voiceBusy || isUnavailable) return;
        try { void addAttachments(droppedFiles(event.dataTransfer)); }
        catch (error) { setAttachmentError((error as Error).message); }
      }}
      style={modelAccent ? { "--flow-fill": modelAccent, "--flow-bg": "color-mix(in srgb, var(--flow-fill) 12%, transparent)" } as React.CSSProperties : undefined}
      data-input-bar
    >
      {discovery && modelAccent && <span key={selectedModel} className={styles.modelLight} aria-hidden="true" />}
      {onOpenModelPicker && onSelectModel && !isUnavailable && (
        <ComposerModelPicker
          selected={selectedModel}
          label={modelCard?.name ?? selectedModel}
          catalog={catalog}
          disabled={voiceBusy || isSending || isPreparing || isAiResponding || choice.rollback}
          onSelect={(id, showEffort) => {
            onSelectModel(id);
            if (!showEffort) inputRef.current?.focus({ preventScroll: true });
          }}
          onOpenCatalog={onOpenModelPicker}
        />
      )}
      {dragActive && <div className={styles.dropZone} role="status">
        <strong>{isSending || isPreparing || voiceBusy || isUnavailable ? 'Finish the current action first' : 'Drop files to attach'}</strong>
        <span>Same formats and limits as Add files · nothing is sent automatically</span>
      </div>}
      {showAddInput && !paused && (
        <div className={styles.modalWrapper} ref={modalRef}>
          <AddSomethingToInput
            onClose={() => setShowAddInput(false)}
            onImageSelect={handleImageSelect}
            onFileSelect={handleFileSelect}
            fileLimits={fileLimits.limits}
            limitsStatus={fileLimits.status}
            onRetryLimits={fileLimits.retry}
            onLibrarySelect={LIBRARY_ENABLED ? () => { setShowAddInput(false); if (!isLoggedIn) setIsLoginOpen(true); else setLibraryOpen(true); } : undefined}
          />
        </div>
      )}

      {libraryOpen && library.owner && <LibraryPicker key={library.owner} owner={library.owner} modelId={selectedModel}
        currentIds={savedFiles.map(f=>f.fileId)} current={[...images.map(f=>f.file),...files.map(f=>f.file),...savedFiles.map(libraryInput)]}
        onClose={()=>setLibraryOpen(false)} onAdd={selected=>{attachLibraryFiles(library.owner!,library.path,selected);setLibraryOpen(false);}} />}
      {LIBRARY_ENABLED && library.draft.lostLocal && <p className={styles.attachmentError} role="status">Some device files were not uploaded before this page reloaded. Add them again; your text and saved files are kept. <button type="button" onClick={()=>library.update({lostLocal:false})}>Dismiss</button></p>}
      {savedFiles.length > 0 && (
        <div className={styles.filePreviewRow}>
          {savedFiles.map(file => (
            <div key={file.fileId} className={`${styles.fileChip} ${styles.libraryChip}`}>
              <svg className={styles.libraryChipIcon} width="22" height="22" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
              </svg>
              <div className={styles.fileChipInfo}>
                <span className={styles.fileChipName} title={file.originalName}>{file.originalName}</span>
                <span className={styles.fileChipSize}>Library · {formatFileSize(file.size)}</span>
              </div>
              <button
                type="button"
                className={styles.libraryChipRemove}
                aria-label={`Remove ${file.originalName} from message`}
                disabled={isSending || isPreparing}
                onClick={() => library.update({ files: savedFiles.filter(f => f.fileId !== file.fileId) })}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
      {textTooLong && <p className={styles.attachmentError} role="status">
        {uk ? "Скоротіть текст або виберіть іншу модель. Ліміт символів" :
          "Shorten the text or choose another model. Character limit"} {limits.maxTextChars}.
      </p>}
      {(incompatibleFile || attachmentError) && <p className={styles.attachmentError} role="alert">{incompatibleFile || attachmentError}</p>}
      {(isPreparing || (isSending && (images.length > 0 || files.length > 0 || savedFiles.length > 0))) &&
        <p className={styles.attachmentStatus} role="status">{isPreparing ? "Preparing attachments…" : "Preparing attachments before sending…"}</p>}
      {images.length > 0 && (
        <div className={styles.imagePreviewRow}>
          {images.map((img) => (
            <div key={img.id} className={styles.imageChip}>
              {/* Local blob previews keep their direct URLs for editing and cleanup. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt="pasted preview"
                onClick={() => {
                  if (!isSendingRef.current) setEditingImage(img);
                }}
              />
              <button
                type="button"
                aria-label="Edit image"
                className={styles.editImageBtn}
                onClick={() => {
                  if (!isSendingRef.current) setEditingImage(img);
                }}
              >
                <svg
                  width={12}
                  height={12}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"
                  />
                </svg>
              </button>
              <button
                className={styles.removeImageBtn}
                type="button"
                aria-label="Remove image"
                onClick={() => removeImage(img.id)}
              >
                <svg
                  width={12}
                  height={12}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="currentColor"
                    d="M18.3 5.71a1 1 0 0 0-1.41 0L12 10.59 7.11 5.7A1 1 0 0 0 5.7 7.11L10.59 12 5.7 16.89a1 1 0 1 0 1.41 1.41L12 13.41l4.89 4.89a1 1 0 0 0 1.41-1.41L13.41 12l4.89-4.89a1 1 0 0 0 0-1.4z"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className={styles.filePreviewRow}>
          {files.map((f) => (
            <div key={f.id} className={styles.fileChip}>
              <span className={styles.fileChipExt}>
                {fileExtension(f.file.name)}
              </span>
              <div className={styles.fileChipInfo}>
                <span className={styles.fileChipName} title={f.file.name}>
                  {f.file.name}
                </span>
                <span className={styles.fileChipSize}>
                  {formatFileSize(f.file.size)}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Remove ${f.file.name}`}
                disabled={isSending || isPreparing}
                className={styles.fileChipRemove}
                onClick={() => removeFile(f.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={styles.composerBody} ref={bodyRef}>
        <div className={styles.leftControls} ref={leftControlsRef}>
          <button
            type="button"
            ref={addButtonRef}
            aria-label="Add files and more"
            aria-expanded={showAddInput}
            className={styles.iconWrapper}
            disabled={paused || isSending || isPreparing || voiceBusy || isUnavailable}
            onClick={event => {
              if (isSendingRef.current || voiceBusy) return;
              event.currentTarget.focus({ preventScroll: true });
              setShowAddInput((prev) => !prev);
            }}
          >
            <svg
              className={styles.inputIcon}
              width={28}
              height={28}
              viewBox="0 0 29 29"
              aria-hidden="true"
            >
              <use href="/icons/input-sprite.svg#ib-plus" />
            </svg>
            <InputTooltip openDelayMs={TOOLTIP_OPEN_DELAY_MS}>Add files and more</InputTooltip>
          </button>
        </div>

        <div className={styles.inputSlot}>
          <textarea
            ref={inputRef}
            className={styles.input}
            placeholder={placeholder}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            readOnly={voiceBusy || (!paused && (isSending || isUnavailable))}
            aria-label="Message"
            rows={1}
            maxLength={limits.maxTextChars ?? undefined}
          />
          {waveVisible && (
            <div className={styles.dictationWaveSlot}>
              <DictationWaveform stream={dictation.stream} />
            </div>
          )}
        </div>

        <div className={styles.rightControls} ref={rightControlsRef}>
          <button
            type="button"
            ref={dictateButtonRef}
            className={`${styles.iconWrapper1} ${styles.controlButton}`}
            disabled={
              (paused && !voiceBusy) ||
              isSending ||
              isAiResponding ||
              isUnavailable ||
              dictation.phase === "stopping" ||
              dictation.phase === "transcribing" ||
              !!dictation.recording
            }
            aria-label={
              dictation.phase === "recording"
                ? "Stop dictation"
                : dictation.phase === "requesting"
                  ? "Cancel microphone request"
                  : "Dictate"
            }
            onClick={() => {
              if (dictation.phase === "recording") void finishDictation("edit");
              else if (dictation.phase === "requesting") cancelDictation();
              else startDictation();
            }}
          >
            {dictation.phase === "recording" ? (
              <DictationStopIcon active />
            ) : voiceBusy ? (
              <span className={styles.buttonSpinner} aria-hidden="true" />
            ) : (
              <svg
                className={styles.inputIcon}
                width={35}
                height={35}
                viewBox="0 0 35 35"
                aria-hidden="true"
              >
                {modelAccent ? <g transform="translate(5.5 5.5)" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="8.75" y="2.5" width="6.5" height="12" rx="3.25" />
                  <path d="M5.5 10.75v.9a6.5 6.5 0 0 0 13 0v-.9M12 18.2v3.3m-3.2 0h6.4" />
                </g> : <use href="/icons/input-sprite.svg#ib-microphone" />}
              </svg>
            )}
            <InputTooltip openDelayMs={TOOLTIP_OPEN_DELAY_MS}>
              {dictation.phase === "recording"
                ? "Stop and edit"
                : dictation.phase === "requesting"
                  ? "Cancel"
                  : "Dictate"}
            </InputTooltip>
          </button>

          {waveVisible || dictation.recording ? (
            <button
              type="button"
              className={`${styles.iconWrapper2} ${styles.controlButton} ${styles.voiceSend}`}
              disabled={
                dictation.phase === "stopping" ||
                dictation.phase === "transcribing" ||
                paused ||
                chatPreparing ||
                isAiResponding ||
                isSending
              }
              aria-label="Send dictated message"
              onClick={() => void finishDictation("send")}
            >
              <svg
                className={styles.sendIcon}
                width={35}
                height={35}
                viewBox="0 0 44 44"
                aria-hidden="true"
              >
                <use href="/icons/input-sprite.svg#ib-send" />
              </svg>
              <InputTooltip openDelayMs={TOOLTIP_OPEN_DELAY_MS}>Send dictated message</InputTooltip>
            </button>
          ) : isAiResponding || isSending || stopState ? (
            <button
              type="button"
              className={`${styles.iconWrapper2} ${styles.controlButton}`}
              onClick={onStop}
              disabled={paused || !onStop || stopState !== "ready"}
              aria-label={stopState === "stopping" ? "Stopping response" : stopState === "ready" ? "Stop response" : "Waiting for request acceptance"}
              aria-busy={stopState === "stopping"}
            >
              <svg
                className={styles.sendIcon}
                width={35}
                height={35}
                viewBox="0 0 44 44"
                aria-hidden="true"
              >
                <use href="/icons/input-sprite.svg#ib-stop" />
              </svg>
              <InputTooltip>
                {stopState === "stopping" ? "Stopping..." : stopState === "ready" ? "Stop response" : "Sending..."}
              </InputTooltip>
            </button>
          ) : hasInput || images.length > 0 || files.length > 0 || savedFiles.length > 0 ? (
            <button
              type="button"
              className={`${styles.iconWrapper2} ${styles.controlButton}`}
              disabled={paused || chatPreparing || catalogPending || voiceBusy || isPreparing || isUnavailable || choice.blocked || textTooLong || !!incompatibleFile}
              aria-label="Send message"
              onClick={() => void handleSend()}
            >
              <svg
                className={styles.sendIcon}
                width={35}
                height={35}
                viewBox="0 0 44 44"
                aria-hidden="true"
              >
                <use href="/icons/input-sprite.svg#ib-send" />
              </svg>
              <InputTooltip openDelayMs={TOOLTIP_OPEN_DELAY_MS}>
                {!isLoggedIn ? "Sign in to send message" : chatPreparing ? "Preparing chat..." : "Send message"}
              </InputTooltip>
            </button>
          ) : null}
        </div>

        <span className={styles.measure} ref={measureRef} aria-hidden="true" />
      </div>

      {voiceBusy && (
        <div className={styles.dictationStatus} role="status">
          <span>
            {dictation.phase === "requesting"
              ? "Preparing microphone…"
              : dictation.phase === "recording"
                ? "Listening"
                : "Transcribing…"}
          </span>
          {dictation.phase === "recording" && (
            <span className={styles.recordingTime} aria-hidden="true">
              {Math.floor(elapsedSeconds / 60)}:
              {String(elapsedSeconds % 60).padStart(2, "0")}
            </span>
          )}
          <button type="button" onClick={cancelDictation}>
            Cancel
          </button>
        </div>
      )}
      {(dictation.error || voiceNotice?.scope === dictationScope) && (
        <div className={styles.dictationError}>
          <p role="alert">{dictation.error || voiceNotice?.message}</p>
          {dictation.recording && (
            <div className={styles.recordingActions}>
              <button
                type="button"
                disabled={paused}
                onClick={() => void finishDictation("edit")}
              >
                Retry transcription
              </button>
              <button type="button" onClick={saveRecording}>
                Save audio
              </button>
              <button type="button" onClick={cancelDictation}>
                Discard recording
              </button>
            </div>
          )}
        </div>
      )}

      {(choice.blocked || (choice.enabled && catalog.status === "error")) && (
        <div className={styles.choiceNotice} role="status">
          {choice.rollback ? <>
            <p>{uk ? "Перемикання тимчасово недоступне. Перевірте модель перед надсиланням." :
              "Switching is temporarily unavailable. Check the model before sending."}</p>
            {listed && !isUnavailable && catalog.status === "ready" &&
              <button type="button" disabled={choice.busy} onClick={choice.acceptLegacy}>
                {uk ? "Використати" : "Use"} <bdi dir="ltr">{modelCard?.name ?? selectedModel}</bdi>
              </button>}
          </> : <p>{catalog.status === "error"
            ? uk ? "Не вдалося оновити список моделей. Чернетку збережено." : "Couldn’t refresh models. Your draft is safe."
            : catalog.options[selectedModel]
              ? uk ? "Виберіть доступний рівень міркування." : "Choose an available reasoning level."
              : uk ? "Виберіть доступну модель, щоб продовжити цей чат." : "Select an available model to continue this chat."}</p>}
          <button type="button" onClick={catalog.retry}>{uk ? "Оновити каталог" : "Refresh catalog"}</button>
        </div>
      )}
      {!choice.enabled && !choice.rollback && catalogPending && catalog.status === "error" && <p className={styles.attachmentStatus} role="status">
        Couldn’t verify model availability. <button type="button" onClick={catalog.retry}>Retry</button>
      </p>}
      {isUnavailable && !choice.rollback && (
        <div className={styles.unavailableModelOverlay}>
          <div className={styles.unavailableModelBadge}>
            <span className={styles.unavailableModelDot} />
            <span className={styles.unavailableModelTitle}>
              {discovery ? "Select an available chat model below." : "This chat can no longer be continued."}
            </span>
          </div>
        </div>
      )}

      {editingImage && (
        <ImageEditorModal
          open
          source={editingImage.url}
          fileName={editingImage.file.name}
          onSave={handleEditedImage}
          onClose={() => setEditingImage(null)}
        />
      )}

      <LoginModal open={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
      <ErrorPatchImgModal
        open={isLimitErrorOpen}
        onClose={() => setIsLimitErrorOpen(false)}
        kind={limitErrorKind}
        model={selectedModel}
      />
    </div>
  );
}
