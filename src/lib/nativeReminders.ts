import { useSyncExternalStore } from "react";
import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import { doses } from "./doseLog";
import { isNative, platform } from "./platform";
import { planReminders, type PlannedReminder } from "./reminders";
import { schedules } from "./schedules";

// Keeps the phone's pending notifications in step with the user's schedules.
// Only active in the native app; the web version offers calendar files instead.

export type ReminderPermission = "granted" | "denied" | "prompt" | "unavailable";

let permission: ReminderPermission = isNative ? "prompt" : "unavailable";
/** Android 14 and later only sends reminders on the minute if the person allows "Alarms & reminders" in Settings. */
let onTime = true;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const changed = () => listeners.forEach((l) => l());
const setPermission = (p: ReminderPermission) => {
  permission = p;
  changed();
};

export function useReminderPermission(): ReminderPermission {
  return useSyncExternalStore(
    subscribe,
    () => permission,
    () => permission,
  );
}

/** False when this phone may send reminders late. */
export function useRemindersOnTime(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => onTime,
    () => onTime,
  );
}

async function checkOnTime() {
  if (platform !== "android") return;
  try {
    onTime = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted";
  } catch {
    onTime = false;
  }
  changed();
}

/** Opens Android's "Alarms & reminders" setting. Only ever from a button that says why. */
export async function allowRemindersOnTime(): Promise<void> {
  if (platform !== "android") return;
  await LocalNotifications.changeExactNotificationSetting();
  await syncReminders();
}

function normalise(display: string): ReminderPermission {
  if (display === "granted") return "granted";
  if (display === "denied") return "denied";
  return "prompt";
}

export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (!isNative) return "unavailable";
  const { display } = await LocalNotifications.requestPermissions();
  setPermission(normalise(display));
  await syncReminders();
  return permission;
}

/**
 * Reminders get their own entry in Android's notification settings, where people can change the sound or turn them off.
 * Returns undefined when there isn't one (iPhones, Android 7): Android drops notifications sent to one that isn't there.
 */
async function reminderChannel(): Promise<string | undefined> {
  if (platform !== "android") return undefined;
  try {
    const id = "doses";
    await LocalNotifications.createChannel({
      id,
      name: "Dose reminders",
      description: "When a dose on your schedule is due",
      importance: 4, // shows at the top of the screen, as well as making a sound
      visibility: 0, // on the lock screen, keeps the details hidden if the phone hides private notifications
      vibration: true,
    });
    return id;
  } catch {
    return undefined;
  }
}

/** What the phone is asked to do for one reminder. */
export function toNotification(r: PlannedReminder, exact: boolean, channelId?: string): LocalNotificationSchema {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    // iPhones stay silent unless a sound is named; a name that isn't a file plays the phone's own notification sound.
    sound: "default",
    // allowWhileIdle: without it, Android waits until the phone is next woken up.
    schedule: { at: r.at, allowWhileIdle: true },
    // Asking for exact times without permission makes Android open its settings screen every time.
    isExactNotification: exact,
    extra: { scheduleId: r.scheduleId },
    ...(channelId && { channelId }),
  };
}

let syncing: Promise<void> | null = null;
let again = false;

/** Replace all pending reminders with a fresh plan. Safe to call often. */
export async function syncReminders(): Promise<void> {
  if (!isNative) return;
  if (syncing) {
    again = true;
    return syncing;
  }
  syncing = (async () => {
    try {
      const { display } = await LocalNotifications.checkPermissions();
      setPermission(normalise(display));
      if (display !== "granted") return;
      await checkOnTime();
      const plan = planReminders(schedules.get(), doses.get());
      // Only take away what's no longer wanted. The rest are replaced in place, so a failed re-plan can't leave nothing.
      const wanted = new Set(plan.map((r) => r.id));
      const { notifications: pending } = await LocalNotifications.getPending();
      const stale = pending.filter((n) => !wanted.has(n.id)).map((n) => ({ id: n.id }));
      if (stale.length) await LocalNotifications.cancel({ notifications: stale });
      if (!plan.length) return;
      const channel = await reminderChannel();
      await LocalNotifications.schedule({ notifications: plan.map((r) => toNotification(r, onTime, channel)) });
    } catch (e) {
      console.warn("Could not sync reminders", e);
    } finally {
      syncing = null;
      if (again) {
        again = false;
        void syncReminders();
      }
    }
  })();
  return syncing;
}

/** Call once at startup in the native app. */
export function startReminderSync() {
  if (!isNative) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncReminders(), 400);
  };
  schedules.subscribe(soon);
  doses.subscribe(soon);
  // Re-plan when the app comes back to the foreground so the next 60 are always the ones waiting.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") soon();
  });
  void syncReminders();
}
