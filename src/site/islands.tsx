// The parts of the website that need React: the spinning dial and the vial simulator. The page already contains
// their finished HTML (see pages.tsx), so this only brings them to life; it's loaded after everything else.

import type { ComponentType } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { PeptideDial } from "../components/PeptideDial";
import { VialSimulator } from "../components/VialSimulator";
import { setSiteRoot } from "../lib/router";

// Props come from the page's own data-props, written by pages.tsx with the same component's types.
const ISLANDS: Record<string, ComponentType<never>> = { dial: PeptideDial, vial: VialSimulator };

export function startIslands(root: string) {
  setSiteRoot(root);
  for (const el of document.querySelectorAll<HTMLElement>("[data-island]")) {
    const Island = ISLANDS[el.dataset.island ?? ""] as ComponentType<Record<string, unknown>> | undefined;
    if (!Island) continue;
    const props = JSON.parse(el.dataset.props ?? "{}") as Record<string, unknown>;
    // Swap in one go, so there's never an empty frame.
    flushSync(() => createRoot(el).render(<Island {...props} />));
  }
}
