import { isNative } from "./platform";

// Saving a file works differently in a browser (download link or Web Share)
// and in the native app (write to a cache file, then open the share sheet).

const EXPORTED_KEY = "fiala:exported:v1";

const exported = (): string[] => {
  try {
    const names = JSON.parse(localStorage.getItem(EXPORTED_KEY) ?? "[]");
    return Array.isArray(names) ? names.filter((n) => typeof n === "string") : [];
  } catch {
    return [];
  }
};

/**
 * Phone apps: deletes the copies left behind by earlier exports. Done at the next start, because the app the file was
 * shared to may still be reading it when the share sheet closes.
 */
export async function clearExports(): Promise<void> {
  const names = exported();
  if (!isNative || names.length === 0) return;
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  await Promise.allSettled(names.map((path) => Filesystem.deleteFile({ path, directory: Directory.Cache })));
  localStorage.removeItem(EXPORTED_KEY);
}

export type SaveResult = "shared" | "downloaded" | "cancelled";

function isAbort(e: unknown): boolean {
  if (e instanceof DOMException && e.name === "AbortError") return true;
  // Capacitor's Share plugin rejects with "Share canceled" when the sheet is dismissed.
  return e instanceof Error && /cancel/i.test(e.message);
}

export function canShareFiles(): boolean {
  if (isNative) return true;
  try {
    const probe = new File(["{}"], "probe.json", { type: "application/json" });
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function saveFile(filename: string, contents: string, type: string, opts: { preferShare?: boolean; title?: string } = {}): Promise<SaveResult> {
  if (isNative) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    try {
      localStorage.setItem(EXPORTED_KEY, JSON.stringify([...new Set([...exported(), filename])]));
    } catch {
      // No room to note it down: the export still matters more.
    }
    const { uri } = await Filesystem.writeFile({ path: filename, data: contents, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: opts.title ?? filename, files: [uri] });
      return "shared";
    } catch (e) {
      if (isAbort(e)) return "cancelled";
      throw e;
    }
  }

  if (opts.preferShare && canShareFiles()) {
    try {
      await navigator.share({ files: [new File([contents], filename, { type })], title: opts.title ?? filename });
      return "shared";
    } catch (e) {
      if (isAbort(e)) return "cancelled";
      // Fall through to a download.
    }
  }

  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  // Some browsers (Firefox) only honour clicks on links that are in the document.
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

export type LinkShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Share a link with the phone's share sheet, or copy it where sharing isn't available. */
export async function shareLink(url: string, title: string): Promise<LinkShareResult> {
  try {
    if (isNative) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, url });
      return "shared";
    }
    if (typeof navigator.share === "function") {
      await navigator.share({ title, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (err) {
    return isAbort(err) ? "cancelled" : "failed";
  }
}
