// The composer, card sliders and model descriptions share one slot per chat shell.
export function createModelPanels() {
  let active: (() => void) | undefined;
  let revision = 0;

  return {
    show(dismiss: () => void) {
      ++revision;
      const previous = active;
      active = dismiss;
      previous?.();
      return () => {
        if (active === dismiss) active = undefined;
      };
    },

    // Starting a drag also invalidates any tooltip still waiting to appear.
    dismiss() {
      ++revision;
      const previous = active;
      active = undefined;
      previous?.();
    },

    // A delayed hover must not replace a newer click or keyboard selection.
    // A normal fade-out of the preceding card still allows the hover to finish.
    beginHover() {
      const started = revision;
      return () => started === revision;
    },
  };
}
