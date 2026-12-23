import { useSyncExternalStore } from "react";

// Tiny on-device collection store backed by localStorage.
// Module-level state + useSyncExternalStore means every component reading
// the same collection sees the same data, and other tabs stay in sync too.

export interface Collection<T extends { id: string }> {
  use(): T[];
  get(): T[];
  add(item: Omit<T, "id">): T;
  update(id: string, patch: Partial<Omit<T, "id">>): void;
  remove(id: string): void;
  /** Replace the whole collection (used by restore). */
  replaceAll(items: T[]): void;
  /** Listen for changes outside React; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function hasStorage(): boolean {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

/**
 * One-time move of a value from an old storage key to a new one (e.g. after
 * the app was renamed), so existing users keep their data. Never overwrites
 * data already saved under the new key.
 */
export function migrateKey(fromKey: string, toKey: string) {
  if (!hasStorage()) return;
  try {
    const old = localStorage.getItem(fromKey);
    if (old === null) return;
    if (localStorage.getItem(toKey) === null) localStorage.setItem(toKey, old);
    localStorage.removeItem(fromKey);
  } catch {
    // Storage blocked: nothing to migrate.
  }
}

// ---------- Changes that couldn't be saved ----------
// A full or blocked storage must never pass for a saved dose, so failed saves are
// remembered here until they succeed and the app shows a warning meanwhile.

const unsaved = new Map<string, () => boolean>();
const unsavedListeners = new Set<() => void>();

function noteSave(key: string, ok: boolean, retry: () => boolean) {
  const before = unsaved.size;
  if (ok) unsaved.delete(key);
  else unsaved.set(key, retry);
  if (unsaved.size !== before) unsavedListeners.forEach((l) => l());
}

/** True while something the user changed exists only on screen, not on the device. */
export const hasUnsaved = () => unsaved.size > 0;

/** Try every failed save again; true once nothing is left unsaved. */
export function retryUnsaved(): boolean {
  for (const [key, retry] of [...unsaved]) noteSave(key, retry(), retry);
  return !hasUnsaved();
}

export function useUnsaved(): boolean {
  return useSyncExternalStore(
    (l) => {
      unsavedListeners.add(l);
      return () => unsavedListeners.delete(l);
    },
    hasUnsaved,
    hasUnsaved,
  );
}

export function createCollection<T extends { id: string }>(
  key: string,
  normalize: (items: T[]) => T[] = (items) => items,
  legacyKey?: string,
): Collection<T> {
  const listeners = new Set<() => void>();
  if (legacyKey) migrateKey(legacyKey, key);

  const read = (): T[] => {
    if (!hasStorage()) return [];
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) throw new Error("not a list");
      return normalize(parsed);
    } catch {
      // Unreadable. Keep a copy, because the next save writes over the original.
      try {
        if (raw) localStorage.setItem(`${key}:unreadable`, raw);
      } catch {
        // No room for a copy.
      }
      return [];
    }
  };

  let items = read();

  const save = (): boolean => {
    if (!hasStorage()) return false;
    try {
      localStorage.setItem(key, JSON.stringify(items));
      return true;
    } catch {
      return false; // Storage full or blocked (private mode).
    }
  };

  const set = (next: T[]) => {
    items = normalize(next);
    noteSave(key, save(), save);
    listeners.forEach((l) => l());
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key === key) {
        items = read();
        listeners.forEach((l) => l());
      }
    });
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => items;

  return {
    use: () => useSyncExternalStore(subscribe, get, get),
    get,
    add(item) {
      const created = { ...item, id: newId() } as T;
      set([created, ...items]);
      return created;
    },
    update(id, patch) {
      set(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    },
    remove(id) {
      set(items.filter((i) => i.id !== id));
    },
    replaceAll(next) {
      set(next);
    },
    subscribe,
  };
}
