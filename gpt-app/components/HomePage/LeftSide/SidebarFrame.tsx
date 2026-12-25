import {
  useEffect, useState, useSyncExternalStore,
  type CSSProperties, type PointerEvent, type ReactNode, type RefObject,
} from "react";
import { useLayoutPreference } from "@/hooks/useLayoutPreference";
import { chatLocale } from "@/lib/chat/reasoning";
import styles from "./LeftSide.module.css";

const MIN_WIDTH = 320;
const DEFAULT_WIDTH = 386;
const MAX_WIDTH = 560;

function isValidWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= MIN_WIDTH && value <= MAX_WIDTH;
}

function subscribe(resize: () => void) {
  window.addEventListener("resize", resize);
  return () => window.removeEventListener("resize", resize);
}

function widthLimit() {
  // Leave at least as much room as the original split at the desktop breakpoint.
  return Math.min(MAX_WIDTH, Math.max(DEFAULT_WIDTH, window.innerWidth - (768 - DEFAULT_WIDTH)));
}

type Drag = { pointerId: number; startX: number; startWidth: number; width: number };

// Keep the chat list as children so dragging only re-renders the frame.
export default function SidebarFrame({ sidebar, expanded, sliding, children }: {
  sidebar: RefObject<HTMLDivElement | null>;
  expanded: boolean;
  sliding: boolean;
  children: ReactNode;
}) {
  const [preferred, saveWidth] = useLayoutPreference<number>("sidebar-width", DEFAULT_WIDTH, isValidWidth);
  const limit = useSyncExternalStore(subscribe, widthLimit, () => DEFAULT_WIDTH);
  const [drag, setDrag] = useState<Drag | null>(null);
  const resizing = drag !== null;
  const clamp = (value: number) => Math.max(MIN_WIDTH, Math.min(Math.round(value), limit));
  const width = clamp(drag?.width ?? preferred);
  const uk = chatLocale() === "uk";

  useEffect(() => {
    if (!resizing) return;
    const cancel = () => setDrag(null);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
    };
  }, [resizing]);

  const cancelPointer = (event: PointerEvent) => {
    if (event.pointerId === drag?.pointerId) setDrag(null);
  };

  const move = (event: PointerEvent, finish = false) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const next = clamp(drag.startWidth + event.clientX - drag.startX);
    if (finish) {
      setDrag(null);
      if (next !== drag.startWidth) saveWidth(next);
    } else if (next !== drag.width) {
      setDrag({ ...drag, width: next });
    }
  };

  return (
    <div ref={sidebar} className={styles.chatsScrollArea}
      style={{ "--sidebar-width": `${width}px` } as CSSProperties}
      data-expanded={expanded} data-sliding={sliding || undefined}>
      {children}
      {expanded && !sliding && <div
        className={styles.resizer}
        role="separator"
        tabIndex={0}
        aria-label={uk ? "Ширина бічної панелі" : "Sidebar width"}
        aria-orientation="vertical"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={limit}
        aria-valuenow={width}
        aria-valuetext={`${width} ${uk ? "пікс." : "px"}`}
        title={uk ? "Перетягніть, щоб змінити ширину. Подвійний клік відновить початкову ширину." : "Drag to resize. Double-click to reset."}
        data-resizing={resizing || undefined}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || drag) return;
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          setDrag({ pointerId: event.pointerId, startX: event.clientX, startWidth: width, width });
        }}
        onPointerMove={event => move(event)}
        onPointerUp={event => move(event, true)}
        onPointerCancel={cancelPointer}
        onLostPointerCapture={cancelPointer}
        onDoubleClick={() => saveWidth(DEFAULT_WIDTH)}
        onBlur={() => setDrag(null)}
        onKeyDown={event => {
          if (drag) {
            if (event.key === "Escape") setDrag(null);
            return;
          }
          const next = ({
            ArrowLeft: width - 8, ArrowRight: width + 8,
            Home: MIN_WIDTH, End: limit, Enter: DEFAULT_WIDTH,
          } as Record<string, number>)[event.key];
          if (next === undefined) return;
          event.preventDefault();
          saveWidth(clamp(next));
        }}
      />}
    </div>
  );
}
