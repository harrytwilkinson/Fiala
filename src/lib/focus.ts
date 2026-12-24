// Where the keyboard and the screen reader go when the thing they were on disappears. Without this they start
// again from the top of the page.

import { useEffect, useRef } from "react";

/** Moves focus to an element, including ones that aren't normally a stop, such as a heading. */
export function focusOn(el: Element | null | undefined, options?: FocusOptions) {
  if (!(el instanceof HTMLElement)) return;
  if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.tabIndex = -1;
  el.focus(options);
}

/**
 * For a form that opens in place of its button. Focus goes to the form's heading when it opens, and back to the button
 * when it closes. Put the returned ref on an element around both.
 */
export function useSwapFocus(open: boolean) {
  const around = useRef<HTMLDivElement>(null);
  const before = useRef(open);
  useEffect(() => {
    if (before.current === open) return;
    before.current = open;
    focusOn(around.current?.querySelector(open ? "h2" : "button"));
  }, [open]);
  return around;
}
