import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Schedule } from "./schedules";

// Runs the real sync against a pretend phone that behaves like the notification plugin.
const phone = vi.hoisted(() => ({
  exact: "denied",
  pending: new Map<number, { id: number; sound?: string; isExactNotification?: boolean; schedule?: { at: Date; allowWhileIdle?: boolean }; channelId?: string }>(),
  settingsOpened: 0,
  failSchedule: false,
  /** Android 8 and later: notifications sent to a channel that isn't here never appear. */
  channels: new Set<string>(),
  noChannels: false,
}));

vi.mock("./platform", () => ({ isNative: true, platform: "android" }));
vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    checkPermissions: async () => ({ display: "granted" }),
    requestPermissions: async () => ({ display: "granted" }),
    checkExactNotificationSetting: async () => ({ exact_alarm: phone.exact }),
    changeExactNotificationSetting: async () => {
      phone.settingsOpened++;
      phone.exact = "granted";
      return { exact_alarm: phone.exact };
    },
    createChannel: async ({ id }: { id: string }) => {
      if (phone.noChannels) throw new Error("not on this version of Android");
      phone.channels.add(id);
    },
    getPending: async () => ({ notifications: [...phone.pending.values()] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => notifications.forEach((n) => phone.pending.delete(n.id)),
    schedule: async ({ notifications }: { notifications: { id: number; isExactNotification?: boolean; channelId?: string }[] }) => {
      if (phone.failSchedule) throw new Error("no");
      if (notifications.some((n) => n.channelId && !phone.channels.has(n.channelId))) throw new Error("no such channel");
      // Android opens its settings screen when exact times are asked for without permission.
      if (phone.exact !== "granted" && notifications.some((n) => n.isExactNotification !== false)) phone.settingsOpened++;
      notifications.forEach((n) => phone.pending.set(n.id, n));
    },
  },
}));

const { allowRemindersOnTime, startReminderSync, syncReminders } = await import("./nativeReminders");
const { schedules } = await import("./schedules");

const daily = (id: string): Schedule => ({
  id,
  peptideId: "bpc-157",
  peptideName: "BPC-157",
  amount: 250,
  unit: "mcg",
  frequency: { kind: "interval", everyDays: 1 },
  time: "08:30",
  startDate: "2026-01-01",
  active: true,
});

beforeEach(() => {
  Object.assign(phone, { exact: "denied", settingsOpened: 0, failSchedule: false, noChannels: false });
  phone.pending.clear();
  phone.channels.clear();
  schedules.replaceAll([daily("a")]);
});

describe("reminders on the phone", () => {
  it("never opens a settings screen by itself, however often it runs", async () => {
    for (let i = 0; i < 5; i++) await syncReminders();
    expect(phone.settingsOpened).toBe(0);
    expect(phone.pending.size).toBe(60);
  });

  it("makes a sound and wakes a sleeping phone", async () => {
    await syncReminders();
    for (const n of phone.pending.values()) {
      expect(n.sound).toBeTruthy();
      expect(n.schedule?.allowWhileIdle).toBe(true);
      expect(n.isExactNotification).toBe(false);
    }
  });

  it("has its own entry in the phone's notification settings", async () => {
    await syncReminders();
    expect([...phone.channels]).toEqual(["doses"]);
    expect([...phone.pending.values()].every((n) => n.channelId === "doses")).toBe(true);
  });

  it("still sets reminders on a phone without notification channels", async () => {
    phone.noChannels = true;
    await syncReminders();
    expect(phone.pending.size).toBe(60);
    expect([...phone.pending.values()].some((n) => n.channelId)).toBe(false);
  });

  it("switches to exact times once they're allowed", async () => {
    await allowRemindersOnTime();
    expect(phone.settingsOpened).toBe(1);
    expect([...phone.pending.values()].every((n) => n.isExactNotification)).toBe(true);
  });

  it("removes reminders for a deleted schedule", async () => {
    schedules.replaceAll([daily("a"), daily("b")]);
    await syncReminders();
    schedules.replaceAll([daily("b")]);
    await syncReminders();
    const { reminderId } = await import("./reminders");
    const { addDays, localDateKey } = await import("./dates");
    const tomorrow = addDays(localDateKey(), 1);
    expect(phone.pending.has(reminderId("a", tomorrow))).toBe(false);
    expect(phone.pending.has(reminderId("b", tomorrow))).toBe(true);
  });

  it("keeps the reminders already set if a new plan can't be saved", async () => {
    await syncReminders();
    phone.failSchedule = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await syncReminders();
    expect(phone.pending.size).toBe(60);
    warn.mockRestore();
  });

  it("plans again by itself when a schedule changes", async () => {
    vi.stubGlobal("document", { addEventListener() {}, visibilityState: "visible" });
    startReminderSync();
    await vi.waitFor(() => expect(phone.pending.size).toBe(60));
    schedules.replaceAll([]);
    await vi.waitFor(() => expect(phone.pending.size).toBe(0), { timeout: 2000 });
    vi.unstubAllGlobals();
  });
});
