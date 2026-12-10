import { autoUpdate, computePosition, flip, offset, shift, size } from "@floating-ui/dom";

const edgePadding = 8;

export function watchTooltipPosition(
  trigger: HTMLElement,
  tooltip: HTMLElement,
  placement: "bottom" | "bottom-end",
  gap: number,
  horizontalBoundary?: HTMLElement,
) {
  let revision = 0;
  const middleware = [
    offset(gap),
    flip({ padding: edgePadding, crossAxis: false, flipAlignment: false }),
    shift({ padding: edgePadding, boundary: horizontalBoundary }),
    size({
      padding: edgePadding,
      apply({ availableHeight }) {
        tooltip.style.maxHeight = `${Math.max(0, availableHeight)}px`;
      },
    }),
  ];
  const stop = autoUpdate(trigger, tooltip, async () => {
    const current = ++revision;
    const { x, y } = await computePosition(trigger, tooltip, { placement, middleware });
    if (current !== revision) return;
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  });
  return () => {
    ++revision;
    stop();
  };
}
