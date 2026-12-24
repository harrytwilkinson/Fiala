import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handle, type Env } from "../../worker/src/index";
import wrangler from "../../worker/wrangler.toml?raw";
import { currentOffer, trialLeft } from "./plus";
import { publicKeyFor, signClaim, verifyCode } from "./plusToken";
import { PLUS_OFFERS, type PlusOffer } from "./site";

const SECRET = "test-signing-secret-that-is-long-enough-123";
const PUBLIC = publicKeyFor(SECRET);

describe("unlock codes", () => {
  it("verify when signed with the matching key, and carry the claim", () => {
    const code = signClaim({ ref: "abc123", email: "a@b.c", iat: 1_800_000_000 }, SECRET);
    expect(code.startsWith("FIALA1.")).toBe(true);
    expect(verifyCode(code, PUBLIC)).toEqual({ ref: "abc123", email: "a@b.c", iat: 1_800_000_000 });
    expect(verifyCode(`  ${code.slice(0, 40)}\n${code.slice(40)} `, PUBLIC)).not.toBeNull(); // pasted with line breaks
  });

  it("reject forged, tampered or malformed codes", () => {
    const code = signClaim({ ref: "abc123", iat: 1 }, SECRET);
    expect(verifyCode(signClaim({ ref: "abc123", iat: 1 }, "some-other-secret-that-is-long-enough"), PUBLIC)).toBeNull();
    const [, body, sig] = code.split(".");
    const forgedBody = btoa(JSON.stringify({ ref: "zzz", iat: 1 })).replace(/=+$/, "");
    expect(verifyCode(`FIALA1.${forgedBody}.${sig}`, PUBLIC)).toBeNull();
    expect(verifyCode(`FIALA1.${body}`, PUBLIC)).toBeNull();
    expect(verifyCode("hello", PUBLIC)).toBeNull();
    expect(verifyCode(code, "")).toBeNull();
  });
});

describe("codes already sold", () => {
  it("keep working: the key made from a secret never changes", () => {
    // If this fails, every buyer's code has stopped working. Don't update the value: undo the change.
    expect(PUBLIC).toBe("d38583927a41da5186e58ba09b356c4b9b4158c8a7c420eeff54eef6435a6928");
  });
});

describe("unlock service (worker)", () => {
  const env: Env = { STRIPE_SECRET_KEY: "rk_test_x", PLUS_SIGNING_SECRET: SECRET, STRIPE_PRODUCT_ID: "prod_plus" };
  const session = (over: object = {}) => ({
    id: "cs_test_a1b2c3d4e5f6g7h8i9",
    status: "complete",
    payment_status: "paid",
    customer_details: { email: "buyer@example.com" },
    line_items: { data: [{ price: { product: "prod_plus" } }] },
    ...over,
  });
  const stripe = (status: number, body: object) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
  const claim = (id: string, fetchImpl: typeof fetch, e = env) => handle(new Request(`https://plus.getfiala.com/claim?session_id=${id}`), e, fetchImpl);

  it("returns a verifiable code for a paid Fiala Plus session", async () => {
    const fetchImpl = stripe(200, session());
    const res = await claim("cs_test_a1b2c3d4e5f6g7h8i9", fetchImpl);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const { code } = (await res.json()) as { code: string };
    expect(verifyCode(code, PUBLIC)).toMatchObject({ ref: "d4e5f6g7h8i9", email: "buyer@example.com" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.stripe.com/v1/checkout/sessions/cs_test_a1b2c3d4e5f6g7h8i9?expand[]=line_items");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer rk_test_x");
  });

  it("unlocks purchases from any of the listed Payment Links, and no others", async () => {
    const e: Env = { ...env, STRIPE_PAYMENT_LINK_ID: "plink_old, plink_new" };
    const from = async (payment_link: string | null) => (await claim("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_link })), e)).status;
    expect(await from("plink_old")).toBe(200);
    expect(await from("plink_new")).toBe(200);
    expect(await from("plink_other")).toBe(403);
    expect(await from(null)).toBe(403);
  });

  it("refuses unpaid, unknown, other-product and malformed sessions", async () => {
    const statusOf = async (id: string, f: typeof fetch) => (await claim(id, f)).status;
    expect(await statusOf("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_status: "unpaid", status: "open" })))).toBe(402);
    // Finished at the checkout, but the money hasn't arrived.
    expect(await statusOf("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_status: "unpaid" })))).toBe(402);
    expect(await statusOf("cs_test_a1b2c3d4e5f6g7h8i9", stripe(404, { error: {} }))).toBe(404);
    expect(await statusOf("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ line_items: { data: [{ price: { product: "prod_other" } }] } })))).toBe(403);
    expect(await statusOf("cs_test_a1b2c3d4e5f6g7h8i9", stripe(500, {}))).toBe(502);
    const never = vi.fn();
    expect(await statusOf("../../v1/customers", never as unknown as typeof fetch)).toBe(400);
    expect(never).not.toHaveBeenCalled();
  });

  it("checks the Payment Link when one is configured", async () => {
    const linked = { ...env, STRIPE_PRODUCT_ID: undefined, STRIPE_PAYMENT_LINK_ID: "plink_plus" };
    expect((await claim("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_link: "plink_plus" })), linked)).status).toBe(200);
    expect((await claim("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_link: "plink_other" })), linked)).status).toBe(403);
    expect((await claim("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session({ payment_link: null })), linked)).status).toBe(403);
  });

  it("answers CORS preflight and reports missing configuration", async () => {
    expect((await handle(new Request("https://plus.getfiala.com/claim", { method: "OPTIONS" }), env)).status).toBe(204);
    expect((await claim("cs_test_a1b2c3d4e5f6g7h8i9", stripe(200, session()), { ...env, STRIPE_SECRET_KEY: "" })).status).toBe(503);
  });
});

describe("app unlock", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("unlocks from a purchase, survives a reload, and can be removed", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const plus = await import("./plus");
    const code = signClaim({ ref: "r", email: "x@y.z", iat: 1 }, SECRET);
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ code }), { status: 200 }));
    await plus.claimPurchase("cs_test_123", fetchImpl);
    expect(plus.hasPlus()).toBe(true);
    expect(String((fetchImpl.mock.calls[0] as unknown[])[0])).toBe("https://plus.getfiala.com/claim?session_id=cs_test_123");

    vi.resetModules();
    const reloaded = await import("./plus");
    expect(reloaded.hasPlus()).toBe(true); // read back from storage and re-verified

    reloaded.removePlus();
    expect(reloaded.hasPlus()).toBe(false);
  });

  it("shows a paid feature to buyers and people on a trial, and to nobody else", async () => {
    const shown = async () => {
      vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
      vi.resetModules();
      const [{ createElement }, { renderToStaticMarkup }, { PlusGate }] = await Promise.all([import("react"), import("react-dom/server"), import("../components/PlusGate")]);
      return renderToStaticMarkup(createElement(PlusGate, { feature: "Insights", children: "the insights" }));
    };
    expect(await shown()).not.toContain("the insights");
    // Text put in storage by hand isn't a purchase.
    localStorage.setItem("fiala:plus:v2", JSON.stringify({ code: "FIALA1.bought.honest", unlockedAt: "2026-10-01T00:00:00.000Z" }));
    expect(await shown()).not.toContain("the insights");

    localStorage.setItem("fiala:plus:v2", JSON.stringify({ code: signClaim({ ref: "r", iat: 1 }, SECRET), unlockedAt: "2026-10-01T00:00:00.000Z" }));
    expect(await shown()).toBe("the insights");

    localStorage.removeItem("fiala:plus:v2");
    localStorage.setItem("fiala:plus-trial:v1", new Date().toISOString());
    const trial = await shown();
    expect(trial).toContain("the insights");
    expect(trial).toContain("Free trial");
  });

  it("explains failures and rejects bad codes", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const plus = await import("./plus");
    await expect(plus.claimPurchase("cs_test_1", vi.fn(async () => new Response(JSON.stringify({ error: "unpaid" }), { status: 402 })))).rejects.toThrow(/hasn't completed/);
    await expect(plus.claimPurchase("cs_test_1", vi.fn(async () => Promise.reject(new TypeError("offline"))))).rejects.toThrow(/Couldn't reach/);
    expect(() => plus.unlockWithCode("FIALA1.nope.nope")).toThrow(plus.LicenceError);
    expect(plus.hasPlus()).toBe(false);
  });

  it("finds the code in whatever was pasted: a whole email, a quoted reply, or split over lines", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const plus = await import("./plus");
    const code = signClaim({ ref: "abc123", email: "x@y.z", iat: 1 }, SECRET);
    const lines = code.match(/.{1,60}/g)!;
    for (const pasted of [
      `Your Fiala Plus unlock code:\n\n${code}\n\nKeep this email. Paste the code in Fiala under Track > Plus.`,
      `> Your code:\n> ${lines.join("\n> ")}\n>\n> Thanks`,
      `\ufeff${lines.join("\u200b\r\n")}  `,
      `${code}.`,
    ]) {
      plus.removePlus();
      expect(plus.unlockWithCode(pasted).code).toBe(code);
      expect(plus.plusIsSaved()).toBe(true);
    }
  });

  it("says so when the browser won't store the unlock", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => {} });
    vi.resetModules();
    const plus = await import("./plus");
    plus.unlockWithCode(signClaim({ ref: "abc123", iat: 1 }, SECRET));
    expect(plus.hasPlus()).toBe(true);
    expect(plus.plusIsSaved()).toBe(false);
  });

  it("remembers a purchase until it unlocks, so nobody who paid is left with only a Buy button", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const kept = () => localStorage.getItem("fiala:plus-pending:v1");
    let plus = await import("./plus");
    const offline = vi.fn(async () => Promise.reject(new TypeError("offline")));
    await expect(plus.claimPurchase("cs_test_9", offline)).rejects.toThrow(/Couldn't reach/);
    expect(kept()).toBe("cs_test_9");
    for (const [status, error] of [[402, "unpaid"], [404, "unknown_session"], [502, "stripe_unavailable"]] as const) {
      await expect(plus.claimPurchase("cs_test_9", vi.fn(async () => new Response(JSON.stringify({ error }), { status })))).rejects.toThrow(plus.LicenceError);
      expect(kept()).toBe("cs_test_9");
    }

    // The next visit tries again by itself.
    const code = signClaim({ ref: "abc123", iat: 1 }, SECRET);
    const working = vi.fn(async () => new Response(JSON.stringify({ code })));
    vi.stubGlobal("fetch", working);
    vi.resetModules();
    plus = await import("./plus");
    await plus.resumePurchase();
    expect(plus.hasPlus()).toBe(true);
    expect(kept()).toBeNull();
    await plus.resumePurchase(); // nothing left to ask about
    expect(working).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("forgets a reference that can never unlock Plus, and one unlocked with a code", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const plus = await import("./plus");
    for (const error of ["wrong_product", "bad_session"]) {
      await expect(plus.claimPurchase("cs_test_9", vi.fn(async () => new Response(JSON.stringify({ error }), { status: 400 })))).rejects.toThrow();
      expect(localStorage.getItem("fiala:plus-pending:v1")).toBeNull();
    }
    expect(plus.rememberPurchase("cs_test_9")).toBe(true);
    plus.unlockWithCode(signClaim({ ref: "abc123", iat: 1 }, SECRET));
    expect(localStorage.getItem("fiala:plus-pending:v1")).toBeNull();
  });

  it("gives up on a service that never answers, and asks once when asked twice", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.useFakeTimers();
    try {
      vi.resetModules();
      const plus = await import("./plus");
      const silent = vi.fn((_: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))));
      const first = plus.claimPurchase("cs_test_9", silent as typeof fetch);
      const second = plus.claimPurchase("cs_test_9", silent as typeof fetch);
      const outcome = expect(first).rejects.toThrow(/Couldn't reach/);
      expect(second).toBe(first);
      await vi.advanceTimersByTimeAsync(15_000);
      await outcome;
      expect(silent).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives one free trial of 14 full days, remembered on the device, that never counts as buying", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.useFakeTimers({ now: new Date("2027-01-01T23:00:00Z") });
    try {
      vi.resetModules();
      const plus = await import("./plus");
      plus.startTrial();
      const start = Date.parse(localStorage.getItem("fiala:plus-trial:v1")!);
      expect(start).toBe(Date.now());
      expect(plus.hasPlus()).toBe(false); // so a purchase made during the trial still unlocks

      vi.setSystemTime(new Date("2027-03-01T00:00:00Z"));
      plus.startTrial(); // no second go, now or after a reload
      vi.resetModules();
      (await import("./plus")).startTrial();
      expect(Date.parse(localStorage.getItem("fiala:plus-trial:v1")!)).toBe(start);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps an unlock the browser wouldn't store when another tab changes something else", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => {} });
    const heard: Record<string, (e: { key: string | null }) => void> = {};
    vi.stubGlobal("window", { addEventListener: (type: string, f: (e: { key: string | null }) => void) => (heard[type] = f), removeEventListener: () => {} });
    vi.resetModules();
    const plus = await import("./plus");
    plus.unlockWithCode(signClaim({ ref: "abc123", iat: 1 }, SECRET));
    const stop = plus.subscribe(() => {});
    heard.storage({ key: "fiala:doses:v1" });
    expect(plus.hasPlus()).toBe(true);
    heard.storage({ key: "fiala:plus:v2" }); // removed in the other tab
    expect(plus.hasPlus()).toBe(false);
    stop();
  });

  it("doesn't restart a trial that another tab began", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", PUBLIC);
    vi.resetModules();
    const plus = await import("./plus");
    localStorage.setItem("fiala:plus-trial:v1", "2026-01-01T00:00:00.000Z");
    plus.startTrial();
    expect(localStorage.getItem("fiala:plus-trial:v1")).toBe("2026-01-01T00:00:00.000Z");
  });

  it("offers no trial while Plus can't be bought", async () => {
    vi.stubEnv("VITE_PLUS_PUBLIC_KEY", "");
    vi.resetModules();
    (await import("./plus")).startTrial();
    expect(localStorage.getItem("fiala:plus-trial:v1")).toBeNull();
  });
});

describe("trial length", () => {
  // Local times, as on the phone: these hold in every time zone, and across the clocks changing (late March).
  const at = (month: number, day: number, h = 0, m = 0) => new Date(2027, month - 1, day, h, m).getTime();
  it("gives 14 full days and lasts to the end of the day it names", () => {
    for (const month of [1, 3]) {
      const start = at(month, 15, 23);
      const left = (day: number, h = 0, m = 0) => trialLeft(start, at(month, day, h, m))?.daysLeft ?? 0;
      expect(trialLeft(start, start)?.lastDay).toBe(`2027-0${month}-29`);
      expect(left(15, 23)).toBe(14);
      expect(left(16, 23, 59)).toBe(14);
      expect(left(17)).toBe(13);
      expect(left(28, 23, 59)).toBe(2);
      expect(left(29)).toBe(1);
      expect(left(29, 23, 59)).toBe(1);
      expect(left(30)).toBe(0);
      expect(left(1)).toBe(14); // clock set back: never more than 14
    }
  });
});

describe("prices", () => {
  const offers: PlusOffer[] = [
    { price: "£1", checkoutUrl: "a", paymentLinkId: "plink_a", until: "2027-02-28" },
    { price: "£2", checkoutUrl: "b", paymentLinkId: "plink_b" },
  ];
  it("switch the day after the last day of an offer", () => {
    expect(currentOffer("2027-02-28", offers)).toEqual({ offer: offers[0], next: offers[1] });
    expect(currentOffer("2027-03-01", offers)).toEqual({ offer: offers[1], next: undefined });
  });

  it("shown are the ones the two checkout pages charge", () => {
    expect(PLUS_OFFERS.map((o) => [o.price, o.paymentLinkId])).toEqual([
      ["£19.99", "plink_1UpoOjBgMDUpX9F0v8kQZvfL"],
      ["£29.99", "plink_1UpoOmBgMDUpX9F0aYOwclsY"],
    ]);
  });

  it("on sale are in date order, end with one that lasts, and can all be unlocked", () => {
    const untils = PLUS_OFFERS.slice(0, -1).map((o) => o.until ?? "");
    expect(untils.every((u) => /^\d{4}-\d\d-\d\d$/.test(u))).toBe(true);
    expect(untils).toEqual([...untils].sort());
    expect(PLUS_OFFERS.at(-1)?.until).toBeUndefined();
    // A link the unlock service doesn't know takes the buyer's money and then refuses to unlock Plus.
    const known = /^STRIPE_PAYMENT_LINK_ID = "([^"]*)"/m.exec(wrangler)![1].split(",").map((id) => id.trim());
    expect(known.every((id) => /^plink_\w+$/.test(id))).toBe(true);
    for (const o of PLUS_OFFERS) expect(known).toContain(o.paymentLinkId);
    expect(known).toContain("plink_1UQ26KBgMDUpX9F00JjnhiNi"); // the first £12.99 link: past buyers still need it
    expect(new Set(PLUS_OFFERS.map((o) => o.checkoutUrl)).size).toBe(PLUS_OFFERS.length);
  });
});
