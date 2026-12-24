import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Schedule } from "./schedules";

// Runs the real sync against a pretend phone that behaves like the notification plugin.
const phone = vi.hoisted(() => ({
  exact: "denied",
  pending: new Map<number, { id: number; sound?: string; isExactNotification?: boolean; schedule?: { at: Date; allowWhileIdle?: boolean } }>(),
  settingsOpened: 0,
  failSchedule: false,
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
    getPending: async () => ({ notifications: [...phone.pending.values()] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => notifications.forEach((n) => phone.pending.delete(n.id)),
    schedule: async ({ notifications }: { notifications: { id: number; isExactNotification?: boolean }[] }) => {
      if (phone.failSchedule) throw new Error("no");
      // Android opens its settings screen when exact times are asked for without permission.
      if (phone.exact !== "granted" && notifications.some((n) => n.isExactNotification !== false)) phone.settingsOpened++;
      notifications.forEach((n) => phone.pending.set(n.id, n));
    },
  },
}));

const { allowRemindersOnTime, syncReminders } = await import("./nativeReminders");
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
  Object.assign(phone, { exact: "denied", settingsOpened: 0, failSchedule: false });
  phone.pending.clear();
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
});
