"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMaintenance } from "@/lib/release/useMaintenance";
import { isMaintenancePaused, maintenanceEpoch } from "@/lib/release/maintenance";
import { useLibraryPages } from "@/hooks/useLibraryPages";
import { useFileLimits } from "@/hooks/useFileLimits";
import { downloadFile } from "@/lib/files/api";
import { preparationErrorMessage } from "@/lib/files/preparation";
import {
  deleteLibraryFile,
  getLibraryFile,
  loadStorageLimits,
  uploadLibraryFile,
} from "@/lib/files/libraryApi";
import {
  attachmentReason,
  libraryCategory,
  libraryInput,
  storageUploadError,
  type LibraryFile,
} from "@/lib/files/library";
import { forgetLibraryFile } from "@/lib/files/libraryDraft";
import { fileSize, extension } from "@/lib/files/types";
import { PreviewPanel } from "./FileWorkspace";
import LibraryDeleteDialog from "./LibraryDeleteDialog";
import styles from "./Library.module.css";

export default function LibraryBrowser({
  owner,
  modelId,
  picker = false,
  current = [],
  currentIds = [],
  onAdd,
  addLabel = "Add to current chat",
}: {
  owner: string;
  modelId: string;
  picker?: boolean;
  current?: { name: string; size: number }[];
  currentIds?: string[];
  onAdd: (files: LibraryFile[]) => void;
  addLabel?: string;
}) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");
  const [chosen, setSelected] = useState<LibraryFile[]>([]);
  const paused = useMaintenance();
  const selected = useMemo(() => new Set(chosen.map(file => file.fileId)), [chosen]);
  const [preview, setPreview] = useState<LibraryFile | null>(null);
  const [deleting, setDeleting] = useState<LibraryFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const { data, loading, loadMore, pageError } = useLibraryPages(owner, refresh, { q: query, category, source, sort });
  const section = useRef<HTMLElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lifetime = useRef<AbortController | null>(null);
  const operation = useRef(false);
  const limits = useFileLimits(modelId, owner);
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, [owner]);
  useEffect(() => {
    if (!data?.nextCursor || loading || pageError || !more.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadMore();
    }, { root: section.current, rootMargin: "0px 0px 120px" });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [data?.nextCursor, loading, pageError, loadMore]);
  useEffect(() => {
    const reload = () => {
      if (!operation.current) setRefresh((n) => n + 1);
    };
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, []);
  const rows = data?.files ?? [];
  const filtered = !!query || source !== "all" || category !== "all";
  const toAttach = chosen.filter((f) => !currentIds.includes(f.fileId));
  const reason = (file: LibraryFile) =>
    attachmentReason(file, limits.limits, current);
  const add = async () => {
    if (isMaintenancePaused() || operation.current || !toAttach.length) return;
    const epoch = maintenanceEpoch();
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      const signal = lifetime.current!.signal;
      const fresh: LibraryFile[] = [];
      for (const file of toAttach) {
        if (isMaintenancePaused() || epoch !== maintenanceEpoch()) return;
        const latest = await getLibraryFile(file.fileId, signal);
        const invalid = attachmentReason(latest, limits.limits, [
          ...current,
          ...fresh.map(libraryInput),
        ]);
        if (invalid) throw new Error(invalid);
        fresh.push(latest);
      }
      signal.throwIfAborted();
      if (isMaintenancePaused() || epoch !== maintenanceEpoch()) return;
      onAdd(fresh);
      setSelected([]);
    } catch (e) {
      if (!lifetime.current?.signal.aborted)
        setError(preparationErrorMessage(e));
    } finally {
      operation.current = false;
      if (!lifetime.current?.signal.aborted) setBusy(false);
    }
  };
  const upload = async (incoming: File[]) => {
    if (isMaintenancePaused() || operation.current || !incoming.length) return;
    const epoch = maintenanceEpoch();
    operation.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    let added = 0;
    let existing = 0;
    let savedName = "";
    const summary = () => existing
      ? `${added} added · ${existing} already in your library.`
      : `${added} file${added === 1 ? "" : "s"} added.`;
    try {
      const signal = lifetime.current!.signal;
      const storage = await loadStorageLimits(signal);
      for (const file of incoming) {
        const invalid = storageUploadError(file, storage);
        if (invalid) throw new Error(invalid);
      }
      for (const file of incoming) {
        if (isMaintenancePaused() || epoch !== maintenanceEpoch()) {
          setNotice(added || existing ? summary() : "");
          setError("Upload paused. Check your library before selecting the remaining files again.");
          return;
        }
        setNotice(`Uploading ${file.name}…`);
        const result = await uploadLibraryFile(file, signal);
        if (result.outcome === "existing") {
          existing++;
          savedName = result.name;
        } else added++;
      }
      if (!signal.aborted) {
        if (incoming.length === 1 && existing) {
          setNotice(savedName === incoming[0].name ? "Already in your library." : `Already in your library as ${savedName}.`);
        } else setNotice(summary());
      }
    } catch (e) {
      if (!lifetime.current?.signal.aborted) {
        setError(preparationErrorMessage(e));
        setNotice(added || existing ? summary() : "");
      }
    } finally {
      operation.current = false;
      if (!lifetime.current?.signal.aborted) {
        setBusy(false);
        setRefresh((n) => n + 1);
      }
    }
  };
  const remove = async () => {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      for (const file of deleting) {
        lifetime.current!.signal.throwIfAborted();
        await deleteLibraryFile(file.fileId);
        forgetLibraryFile(owner, file.fileId);
        if (preview?.fileId === file.fileId) setPreview(null);
      }
      setNotice("Files deleted. Message history is kept.");
      setSelected([]);
    } catch (e) {
      if (!lifetime.current?.signal.aborted)
        setError(preparationErrorMessage(e));
    } finally {
      operation.current = false;
      if (!lifetime.current?.signal.aborted) {
        setBusy(false);
        setDeleting([]);
        setRefresh((n) => n + 1);
      }
    }
  };
  return (
    <div className={`${styles.workspace} ${picker ? styles.picker : ""}`}>
      <section
        ref={section}
        className={styles.library}
        aria-label={picker ? "Choose saved files" : "Files"}
        onDragOver={(e) => {
          if (!picker && e.dataTransfer.types.includes("Files"))
            e.preventDefault();
        }}
        onDrop={(e) => {
          if (picker) return;
          e.preventDefault();
          void upload(Array.from(e.dataTransfer.files));
        }}
      >
        <header className={styles.header}>
          <div>
            <h1>{picker ? "Add from library" : "Files"}</h1>
            <p>
              {picker
                ? "Choose files for this message."
                : "Your uploads and files created in chat."}
            </p>
          </div>
          {!picker && (
            <button
              className={styles.primary}
              disabled={paused || busy}
              onClick={() => input.current?.click()}
            >
              + Upload files
            </button>
          )}
        </header>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            const next = Array.from(e.target.files ?? []);
            e.target.value = "";
            void upload(next);
          }}
        />
        {data && !picker && (
          <div className={styles.quota}>
            <span>
              {data.quota.count.toLocaleString("en-US")}{data.quota.maxCount !== null && ` / ${data.quota.maxCount.toLocaleString("en-US")}`} {data.quota.count === 1 && data.quota.maxCount === null ? "file" : "files"}
            </span>
            <span>
              {(data.quota.bytes / 1e6).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}{" "}
              MB of{" "}
              {(data.quota.maxBytes / 1e9).toLocaleString("en-US", {
                maximumFractionDigits: 2,
              })}{" "}
              GB used
            </span>
            <progress
              value={Math.min(data.quota.bytes, data.quota.maxBytes)}
              max={data.quota.maxBytes}
              aria-label="Storage used"
            />
          </div>
        )}
        <div className={styles.search}>
          <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="6" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            aria-label="Search files"
            maxLength={256}
            placeholder="Search files…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className={styles.filters}>
          <select
            aria-label="File type"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All types</option>
            {[
              "Documents",
              "Spreadsheets",
              "Images",
              "Text & code",
              "Archives",
              "Presentations",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="File source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="all">All sources</option>
            <option value="upload">Uploaded</option>
            <option value="generated">Generated</option>
          </select>
          <select
            aria-label="Sort files"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name</option>
            <option value="size">Largest first</option>
          </select>
          <button
            disabled={loading || busy}
            onClick={() => {
              setError("");
              setRefresh((n) => n + 1);
            }}
            aria-label="Refresh files"
          >
            ↻
          </button>
        </div>
        {error && (
          <div className={styles.error} role="alert">
            {error}
            <button
              onClick={() => {
                setError("");
                setRefresh((n) => n + 1);
              }}
              disabled={busy}
            >
              Retry
            </button>
          </div>
        )}
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        {limits.status === "error" && (
          <p className={styles.notice}>
            Could not confirm attachment limits.{" "}
            <button onClick={limits.retry}>Retry limits</button>
          </p>
        )}
        {pageError && (
          <div className={styles.error} role="alert">
            {pageError} <button onClick={loadMore} disabled={loading}>Retry page</button>
          </div>
        )}
        {loading && !data ? (
          <div className={styles.empty} role="status">
            Loading your files…
          </div>
        ) : !rows.length && pageError ? null : !rows.length ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>▤</span>
            <h2>
              {filtered
                ? "No matching files"
                : "Your files, ready when you need them"}
            </h2>
            <p>
              {filtered
                ? "Try another name or filter."
                : "Upload a file here or save one through chat. Only files you choose are attached."}
            </p>
          </div>
        ) : (
          <div className={styles.list}>
            <div className={styles.columns}>
              <span>Name</span>
              <span>Source</span>
              <span>Size</span>
              <span>Actions</span>
            </div>
            {rows.map((file) => {
              const attached = currentIds.includes(file.fileId);
              const blocked = picker ? reason(file) : null;
              const checked = selected.has(file.fileId);
              return (
                <div
                  className={`${styles.row} ${checked ? styles.selected : ""}`}
                  key={file.fileId}
                >
                  <div className={styles.identity}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${file.originalName}`}
                      checked={checked}
                      disabled={busy || (picker && attached) || !!blocked}
                      onChange={() => {
                        setError("");
                        setSelected((items) =>
                          checked
                            ? items.filter((item) => item.fileId !== file.fileId)
                            : [...items, file],
                        );
                      }}
                    />
                    <span className={styles.fileIcon}>
                      {extension(file.originalName).slice(0, 4).toUpperCase()}
                    </span>
                    <div>
                      <button
                        className={styles.fileName}
                        onClick={() => setPreview(file)}
                      >
                        {file.originalName}
                      </button>
                      <small>
                        {attached
                          ? "Already attached"
                          : blocked ||
                            (file.status !== "ready"
                              ? "File unavailable"
                              : file.expiresAt
                                ? "Temporary upload · attach before expiry"
                                : file.createdAt
                                  ? new Date(
                                      file.createdAt,
                                    ).toLocaleDateString()
                                  : libraryCategory(file.originalName))}
                      </small>
                    </div>
                  </div>
                  <span className={styles.source}>
                    {file.source === "generated" ? "Generated" : "Uploaded"}
                  </span>
                  <span className={styles.size}>{fileSize(file.size)}</span>
                  <div className={styles.actions}>
                    <button
                      aria-label={`Download ${file.originalName}`}
                      disabled={busy || file.status !== "ready"}
                      onClick={() =>
                        void downloadFile(file).catch((e) =>
                          setError(preparationErrorMessage(e)),
                        )
                      }
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        aria-hidden="true"
                      >
                        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
                      </svg>
                    </button>
                    {!picker && (
                      <button
                        aria-label={`Delete ${file.originalName}`}
                        disabled={busy}
                        onClick={() => setDeleting([file])}
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          aria-hidden="true"
                        >
                          <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {data?.nextCursor && !pageError && (
          <button className={styles.more} ref={more} disabled={loading} onClick={loadMore}>
            {loading ? "Loading more files…" : "Load more files"}
          </button>
        )}
        <footer className={styles.selection}>
          <span aria-live="polite">{selected.size} selected</span>
          <div>
            {!picker && selected.size > 0 && (
              <button disabled={busy} onClick={() => setDeleting(chosen)}>
                Delete
              </button>
            )}
            <button
              className={styles.primary}
              disabled={
                paused || busy || (loading && !data) || !!error || !toAttach.length || !limits.limits
              }
              onClick={() => void add()}
            >
              {busy
                ? "Please wait…"
                : picker
                  ? `Add ${chosen.length || ""} file${chosen.length === 1 ? "" : "s"}`
                  : addLabel}
            </button>
          </div>
          {picker && <small>Your message will not be sent.</small>}
        </footer>
      </section>
      {preview && (
        <PreviewPanel file={preview} close={() => setPreview(null)} />
      )}
      {deleting.length > 0 && (
        <LibraryDeleteDialog
          files={deleting}
          busy={busy}
          onCancel={() => setDeleting([])}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
