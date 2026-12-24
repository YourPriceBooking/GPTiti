import { useCallback, useId, useLayoutEffect, useRef } from "react";

function sidebarAreas() {
  return document.querySelectorAll<HTMLElement>("[data-desktop-sidebar] [data-sidebar-scroll]");
}

export function useNewChatTransition() {
  const owner = useId();
  // App Router's push() has no completion promise. The old shell unmounts
  // when the destination mounts. Run after its layout effects, before paint.
  const onCommit = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => {
    const commit = onCommit.current;
    onCommit.current = null;
    if (commit) queueMicrotask(commit);
  }, []);

  return useCallback((navigate: () => void) => {
    const root = document.documentElement;
    // Ignore a double click on this page, but let the next page start its own
    // transition even if the previous fade is still finishing.
    if (root.dataset.newChatTransition === owner) return;

    const positions = new Map(Array.from(sidebarAreas(), el => [el.dataset.sidebarScroll, el.scrollTop]));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let finish: (() => void) | undefined;
    onCommit.current = () => {
      // The desktop sidebar is outside the fade but is remounted by the router.
      for (const area of sidebarAreas()) {
        const top = positions.get(area.dataset.sidebarScroll);
        if (top) area.scrollTo({ top, behavior: "instant" });
      }
      if (finish) finish();
      else if (!reduced) {
        document.querySelector("[data-chat-pane]")?.animate(
          [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" },
        );
      }
    };

    if (reduced || !document.startViewTransition) {
      navigate();
      return;
    }

    root.dataset.newChatTransition = owner;
    const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
      // Release the snapshot if the route isn't cached. The incoming pane
      // still fades in once the router commits, without delaying navigation.
      const timeout = window.setTimeout(() => {
        transition.skipTransition();
        finish?.();
      }, 450);
      finish = () => {
        window.clearTimeout(timeout);
        finish = undefined;
        resolve();
      };
      navigate();
    }));

    const cleanup = () => {
      finish?.();
      if (root.dataset.newChatTransition === owner) delete root.dataset.newChatTransition;
    };
    void transition.finished.then(cleanup, cleanup);
  }, [owner]);
}
