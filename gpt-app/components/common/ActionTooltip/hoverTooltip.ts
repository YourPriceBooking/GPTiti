export const TOOLTIP_OPEN_DELAY_MS = 500;
export const TOOLTIP_CLOSE_DELAY_MS = 300;

export function bindHoverTooltip(trigger: HTMLElement, setOpen: (open: boolean) => void, openDelayMs: number) {
  const canHover = window.matchMedia("(hover: hover)");
  let timer: number | undefined;
  let hoverVisible = false;
  let dismissed = false;

  function syncVisibility() {
    const visible = !dismissed && (hoverVisible || trigger.matches(":focus-visible"));
    setOpen(visible);
    if (visible) window.addEventListener("keydown", onKeyDown);
    else window.removeEventListener("keydown", onKeyDown);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    window.clearTimeout(timer);
    dismissed = true;
    hoverVisible = false;
    syncVisibility();
  }

  function show() {
    hoverVisible = true;
    syncVisibility();
  }

  function beginHover() {
    window.clearTimeout(timer);
    dismissed = false;
    if (hoverVisible || !openDelayMs) show();
    else timer = window.setTimeout(show, openDelayMs);
  }

  function enter(event: PointerEvent) {
    if (event.pointerType !== "touch" && canHover.matches) beginHover();
  }

  function leave() {
    window.clearTimeout(timer);
    if (hoverVisible) {
      timer = window.setTimeout(() => {
        hoverVisible = false;
        syncVisibility();
      }, TOOLTIP_CLOSE_DELAY_MS);
    }
  }

  function focus() {
    dismissed = false;
    syncVisibility();
  }

  trigger.addEventListener("pointerenter", enter);
  trigger.addEventListener("pointerleave", leave);
  trigger.addEventListener("focus", focus);
  trigger.addEventListener("blur", syncVisibility);
  if (canHover.matches && trigger.matches(":hover")) beginHover();
  syncVisibility();
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("keydown", onKeyDown);
    trigger.removeEventListener("pointerenter", enter);
    trigger.removeEventListener("pointerleave", leave);
    trigger.removeEventListener("focus", focus);
    trigger.removeEventListener("blur", syncVisibility);
  };
}
