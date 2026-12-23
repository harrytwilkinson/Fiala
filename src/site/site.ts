// Runs on the website's pages (getfiala.com/peptides/ and so on), which work as plain HTML without it.

import { startAnalytics } from "../lib/analytics";
import { searchItems, type Searchable } from "../lib/search";

const root = document.documentElement.dataset.root ?? "./";

// Someone who picked light or dark in the app gets the same here.
try {
  if (localStorage.getItem("fiala:theme:v1")) void import("../lib/theme").then((t) => t.applyTheme(t.currentTheme()));
} catch {
  // Storage blocked: follow the device.
}

/** The same forgiving search as the app, over rows already on the page. Results replace the list, best match first. */
function startSearch(input: HTMLInputElement, list: HTMLElement) {
  const items = [...list.querySelectorAll<HTMLElement>("[data-find]")].map((el) => ({ ...(JSON.parse(el.dataset.find ?? "{}") as Searchable), el }));
  if (items.length === 0) return;
  const results = items[0].el.parentElement!.cloneNode(false) as HTMLElement;
  const status = document.createElement("p");
  status.className = "cal-fine";
  status.setAttribute("role", "status");
  list.before(status);
  list.after(results);
  const chips = document.querySelector<HTMLElement>("[data-cats]");

  const update = () => {
    const q = input.value.trim();
    const found = q ? searchItems(items, q) : [];
    results.replaceChildren(
      ...found.map((i) => {
        const copy = i.el.cloneNode(true) as HTMLElement;
        copy.removeAttribute("id");
        return copy;
      }),
    );
    results.hidden = !q;
    list.hidden = !!q;
    if (chips) chips.hidden = !!q;
    status.hidden = !q;
    status.textContent = !q ? "" : found.length === 0 ? `Nothing matches “${q}”.` : `${found.length} ${found.length === 1 ? "match" : "matches"}`;
  };
  input.addEventListener("input", update);
  update(); // the browser may have kept what was typed before
}

/** Category chips: without this they jump to the category, with it they show only that one, as in the app. */
function startCategories(chips: HTMLElement, list: HTMLElement) {
  const links = [...chips.querySelectorAll<HTMLAnchorElement>("a")];
  const groups = [...list.querySelectorAll<HTMLElement>("[data-cat]")];
  const show = (id: string) => {
    const known = groups.some((g) => g.id === id);
    for (const g of groups) g.hidden = known && g.id !== id;
    for (const a of links) {
      const on = a.hash === (known ? `#${id}` : "#all");
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
      if (on && known) a.scrollIntoView({ block: "nearest", inline: "center" });
    }
  };
  chips.addEventListener("click", (e) => {
    const a = (e.target as Element).closest("a");
    if (!a) return;
    e.preventDefault();
    history.replaceState(null, "", a.hash === "#all" ? location.pathname : a.hash);
    show(a.hash.slice(1));
  });
  const fromAddress = () => show(location.hash.slice(1));
  addEventListener("hashchange", fromAddress);
  fromAddress();
}

document.documentElement.dataset.ready = ""; // shows the search box, which does nothing without this script
startAnalytics();
const list = document.querySelector<HTMLElement>("[data-find-list]");
const input = document.querySelector<HTMLInputElement>("[data-find-input]");
const chips = document.querySelector<HTMLElement>("[data-cats]");
if (list && input) startSearch(input, list);
if (list && chips) startCategories(chips, list);

// Store builds have none of these pages, so the converter's code stays out of them.
if (__CONVERTER__ && document.querySelector("[data-island]")) void import("./islands").then((m) => m.startIslands(root));
