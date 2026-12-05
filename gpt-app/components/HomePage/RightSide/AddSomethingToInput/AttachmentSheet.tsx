import { useId, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import styles from './AttachmentSheet.module.css';

type Props = {
  children: ReactNode;
  showGuide: boolean;
  onBack: () => void;
  onClose: () => void;
};

export default function AttachmentSheet({ children, showGuide, onBack, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ id: number; y: number } | null>(null);
  const pressedOutside = useRef(false);
  const title = useId();

  useLayoutEffect(() => {
    const element = dialog.current!;
    const viewport = window.visualViewport;
    const fit = () => {
      if (!viewport) return;
      Object.assign(element.style, {
        top: `${viewport.offsetTop}px`, left: `${viewport.offsetLeft}px`,
        width: `${viewport.width}px`, height: `${viewport.height}px`,
      });
    };
    fit();
    element.showModal();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      element.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (showGuide) backButton.current?.focus({ preventScroll: true });
  }, [showGuide]);

  function finishDrag(event: PointerEvent, cancelled: boolean) {
    if (drag.current?.id !== event.pointerId) return;
    const distance = event.clientY - drag.current.y;
    drag.current = null;
    panel.current?.style.removeProperty('--pull');
    if (!cancelled && distance >= 52) onClose();
  }

  return (
    <dialog ref={dialog} className={styles.overlay} aria-labelledby={title}
      onCancel={event => { event.preventDefault(); if (showGuide) onBack(); else onClose(); }}
      onPointerDown={event => { pressedOutside.current = event.target === event.currentTarget; }}
      onClick={event => { if (pressedOutside.current && event.target === event.currentTarget) onClose(); }}>
      <div ref={panel} className={styles.panel}>
        <div aria-hidden="true" className={styles.handle}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { id: event.pointerId, y: event.clientY };
          }}
          onPointerMove={event => {
            if (drag.current?.id === event.pointerId) {
              panel.current?.style.setProperty('--pull', `${Math.max(0, event.clientY - drag.current.y)}px`);
            }
          }}
          onPointerUp={event => finishDrag(event, false)}
          onLostPointerCapture={event => finishDrag(event, true)}
          onPointerCancel={event => finishDrag(event, true)}
        />
        <header className={styles.header}>
          {showGuide && <button ref={backButton} type="button" onClick={onBack} aria-label="Back to attachments">←</button>}
          <h2 id={title}>{showGuide ? 'Files you can use' : 'Attachments'}</h2>
          <button type="button" onClick={onClose} aria-label="Close attachments">×</button>
        </header>
        <div key={showGuide ? 'guide' : 'actions'} className={styles.scroll}>{children}</div>
      </div>
    </dialog>
  );
}
