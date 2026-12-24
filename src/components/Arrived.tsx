import { useEffect } from "react";
import { focusOn } from "../lib/focus";

const APP_TITLE = document.title;
let first = true;

/** Names the browser tab after the screen, and starts the keyboard and screen reader at its heading. */
export function Arrived() {
  useEffect(() => {
    const heading = document.querySelector("main h1");
    const name = heading?.textContent?.trim();
    document.title = name && name !== "Fiala" ? `${name} · Fiala` : APP_TITLE;
    // Only when the link that was used has gone with the old screen: the tab bar stays, and so does its focus.
    if (!first && document.activeElement === document.body) focusOn(heading, { preventScroll: true });
    first = false;
  }, []);
  return null;
}
