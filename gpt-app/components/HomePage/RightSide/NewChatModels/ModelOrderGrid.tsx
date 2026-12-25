"use client";

import {
  AutoScrollActivator, closestCenter, DndContext, KeyboardSensor, MouseSensor, pointerWithin,
  TouchSensor, useSensor, useSensors, type Announcements, type CollisionDetection,
} from "@dnd-kit/core";
import { restrictToParentElement } from "@dnd-kit/modifiers";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, type ReactNode } from "react";
import type { ModelCard } from "@/config/modelDiscovery";
import { useLayoutPreference } from "@/hooks/useLayoutPreference";
import { chatLocale } from "@/lib/chat/reasoning";
import { useModelPanels } from "./ComposerControls";
import { isModelOrder, mergeModelOrder, orderedCards } from "./modelOrder";
import styles from "./NewChatModels.module.css";

export type CardDrag = ReturnType<typeof useCardDrag>;
type RenderCard = (card: ModelCard, drag?: CardDrag) => ReactNode;

// Use the actual pointer when picking a destination from the edge of a card.
// The nearest center covers the grid gaps and keyboard navigation.
const destination: CollisionDetection = args => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCenter(args);
};

function useCardDrag(id: string) {
  const { attributes, setActivatorNodeRef, setNodeRef, isDragging, listeners, transform, transition } = useSortable({ id });
  return {
    setNodeRef,
    isDragging,
    transform: CSS.Translate.toString(transform),
    transition,
    pick: {
      ref: setActivatorNodeRef,
      "aria-describedby": attributes["aria-describedby"],
      "aria-keyshortcuts": "Shift+Space",
      ...listeners,
      // Preserve native Enter and Space activation when choosing a model.
      onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (event.shiftKey && event.code === "Space") listeners?.onKeyDown(event);
      },
    },
  };
}

function SortableCard({ card, render }: { card: ModelCard; render: RenderCard }) {
  return render(card, useCardDrag(card.id));
}

export function ModelOrderGrid({ cards, render }: { cards: ModelCard[]; render: RenderCard }) {
  const [saved, save] = useLayoutPreference<string[]>("model-order", [], isModelOrder);
  const ordered = orderedCards(cards, saved);
  const suppressClick = useRef(false);
  const ids = ordered.map(card => card.id);
  const panels = useModelPanels();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const uk = chatLocale() === "uk";
  const draggable = uk
    ? "Натисніть Shift і пробіл, щоб перемістити модель. Виберіть місце стрілками, підтвердьте пробілом або скасуйте клавішею Escape."
    : "Press Shift and Space to move a model. Use the arrow keys, then Space to drop or Escape to cancel.";
  const position = (id: string | number) => {
    const index = ids.indexOf(String(id)) + 1;
    return uk ? `Позиція ${index} з ${ids.length}.` : `Position ${index} of ${ids.length}.`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `${ordered.find(card => card.id === active.id)?.name}. ${position(active.id)}`,
    onDragOver: ({ over }) => over ? position(over.id) : undefined,
    onDragEnd: ({ over }) => over ? `${uk ? "Переміщено." : "Moved."} ${position(over.id)}` : undefined,
    onDragCancel: () => uk ? "Переміщення скасовано." : "Move cancelled.",
  };

  return <DndContext sensors={sensors} modifiers={[restrictToParentElement]} collisionDetection={destination}
    accessibility={{ screenReaderInstructions: { draggable }, announcements }}
    autoScroll={{ activator: AutoScrollActivator.DraggableRect, interval: 12, acceleration: 6, threshold: { x: .05, y: .08 } }}
    onDragStart={({ activatorEvent }) => {
      panels.dismiss();
      suppressClick.current = !(activatorEvent instanceof KeyboardEvent);
    }}
    onDragEnd={({ active, over }) => {
      if (!over || active.id === over.id) return;
      const from = ids.indexOf(String(active.id));
      const to = ids.indexOf(String(over.id));
      if (from >= 0 && to >= 0) save(mergeModelOrder(saved, arrayMove(ids, from, to)));
    }}>
    <SortableContext items={ids}>
      <div className={styles.grid}
        // Escape can end a drag long before mouseup. Ignore the resulting
        // click until a fresh press, but never swallow a keyboard selection.
        onPointerDownCapture={() => { suppressClick.current = false; }}
        onClickCapture={event => {
          if (suppressClick.current && event.detail) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}>
        {ordered.map(card => <SortableCard key={card.id} card={card} render={render} />)}
      </div>
    </SortableContext>
  </DndContext>;
}
