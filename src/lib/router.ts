import { useEffect, useState } from "react";

// Minimal hash router: "#/library/bpc-157?x=1" -> { path: ["library", "bpc-157"], query }.
// Hash routing works on any static host with no server rewrites.

export interface Route {
  path: string[];
  query: URLSearchParams;
}

function parse(hash: string): Route {
  const [pathPart, queryPart = ""] = hash.replace(/^#\/?/, "").split("?");
  return { path: pathPart.split("/").filter(Boolean), query: new URLSearchParams(queryPart) };
}

export const currentRoute = (): Route => parse(window.location.hash);

export function useRoute(): Route {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const onChange = () => {
      setRoute(currentRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

let siteRoot: string | null = null;

/** On the website's own pages: the way back to the site root, e.g. "../../". Null inside the app. */
export function setSiteRoot(root: string | null) {
  siteRoot = root;
}

/** Library, stack, guide and glossary pages exist on the website too; everything else opens the app. */
function sitePage(path: string): string | null {
  const [section, id] = path.split("/");
  if (path === "") return "";
  // Store builds ship without these pages.
  if (path === "library/compare" || !__FULL__) return null;
  const folder = { library: "peptides", stacks: "stacks", guides: "vial-guides", glossary: "glossary" }[section];
  return folder ? `${folder}/${id ? `${id}/` : ""}` : null;
}

export function href(path: string, query?: Record<string, string | number | undefined>): string {
  if (siteRoot === null) return appHref(path, query);
  const page = query ? null : sitePage(path);
  return siteRoot + (page ?? appHref(path, query));
}

/** A link into the app itself, even where the website has its own page. */
export const openInApp = (path: string) => (siteRoot ?? "") + appHref(path);

/** A help page, e.g. "support" -> support.html: the same files in the app and on the website. */
export const helpHref = (name: string) => `${siteRoot ?? ""}${name}.html`;

function appHref(path: string, query?: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return `#/${path}${qs ? `?${qs}` : ""}`;
}

export function navigate(path: string, query?: Record<string, string | number | undefined>) {
  window.location.hash = appHref(path, query);
}
