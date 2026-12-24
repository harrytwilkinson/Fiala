// Makes the App Store and Google Play screenshots in app-store/screenshots from the store build, with made-up sample data.
// Needs Playwright, which isn't one of the project's packages:
//   npm run build:store && NODE_PATH=$(npm root -g) node scripts/app-store-screenshots.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");

const DIST = path.resolve(process.argv[2] || "dist");
const OUT = path.resolve(process.argv[3] || "app-store/screenshots");
const NOW = new Date("2027-01-12T09:41:00Z");
// In points at 3x. Two of Apple's accepted iPhone sizes, 1320 x 2868 and 1206 x 2622 pixels, and Google's 9:16 shape, 1080 x 1920.
const SIZES = [
  { name: "iphone-6.9-inch", os: "ios", w: 440, h: 956 },
  { name: "iphone-6.3-inch", os: "ios", w: 402, h: 874 },
  { name: "android-phone", os: "android", w: 360, h: 640 },
];
// The sample data uses licensed medicines only, and the captions name none.
const SHOTS = [
  { file: "1-today", route: "#/", scheme: "dark", title: "Your day<br>on one dial", text: "See what's due, what's done and what's next." },
  { file: "2-log", route: "#/tracker?peptide=semaglutide&amount=0.5&unit=mg", scheme: "light", from: "Log a dose", title: "Log a dose<br>in seconds", text: "Keep track of injection sites so you can rotate them." },
  { file: "3-reminders", route: "#/tracker/schedules", scheme: "light", title: "Reminders<br>when it's time", text: "Set your routine once and get a notification for each dose." },
  { file: "4-vials", route: "#/tracker/vials", scheme: "light", title: "Know what's left<br>in every vial", text: "Doses left, when it runs out and when to discard it." },
  { file: "5-library", route: "#/library", scheme: "light", title: "151 compounds<br>in plain English", text: "What each one is, and how strong the evidence is." },
  { file: "6-peptide", route: "#/library/semaglutide", scheme: "dark", title: "Look closer<br>at every peptide", text: "Research stage, side effects and links to the evidence." },
  { file: "7-progress", route: "#/tracker/body", scheme: "dark", title: "Watch your<br>progress", text: "No account needed. Your log stays on your phone." },
  // Leave this one out when submitting the version without the converter.
  { file: "8-converter", route: "#/calculator", scheme: "light", fill: ["10", "2", "250"], title: "Milligrams to<br>syringe units", text: "Enter the dose you've been prescribed. Fiala only does the maths." },
];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };

/** Stands in for the phone app's own bridge, so the screens show the app's wording rather than the website's. */
function pretendToBeTheApp(os) {
  const answers = { checkExactNotificationSetting: { exact_alarm: "granted" }, checkPermissions: { display: "granted" }, requestPermissions: { display: "granted" }, getPending: { notifications: [] }, schedule: { notifications: [] } };
  const plugin = (name, methods) => ({ name, methods: methods.map((m) => ({ name: m, rtype: "promise" })) });
  if (os === "android") window.androidBridge = { postMessage() {} };
  else window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
  window.Capacitor = {
    PluginHeaders: [plugin("LocalNotifications", ["checkPermissions", "requestPermissions", "getPending", "schedule", "cancel", "createChannel", "checkExactNotificationSetting"]), plugin("App", ["addListener"]), plugin("SystemBars", ["setStyle"]), plugin("Haptics", ["impact", "notification"]), plugin("SplashScreen", ["hide"])],
    nativePromise: async (_plugin, method) => answers[method] ?? {},
    nativeCallback: () => "0",
  };
}

function seed(now) {
  const day = (n) => new Date(now - n * 86_400_000);
  const key = (d) => d.toISOString().slice(0, 10);
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  localStorage.setItem("fiala:onboarded:v1", new Date(now).toISOString());
  const schedules = [
    { id: "a", peptideId: "tesamorelin", peptideName: "Tesamorelin", amount: 1, unit: "mg", frequency: { kind: "interval", everyDays: 1 }, time: "08:00", startDate: key(day(56)), active: true },
    { id: "b", peptideId: "semaglutide", peptideName: "Semaglutide", amount: 0.5, unit: "mg", frequency: { kind: "interval", everyDays: 7 }, time: "19:00", startDate: key(day(56)), active: true },
  ];
  set("fiala:schedules:v1", schedules);
  const sites = ["Abdomen – left", "Abdomen – right", "Thigh – left", "Thigh – right"];
  const doses = [];
  for (let n = 0; n <= 56; n++) {
    for (const [i, s] of schedules.entries()) {
      // Tonight's dose is still to come, and two were missed.
      if (n % s.frequency.everyDays || (i === 1 && n === 0) || (i === 0 && (n === 17 || n === 33))) continue;
      const at = day(n);
      at.setUTCHours(i ? 19 : 8, 4, 0, 0);
      doses.push({ id: s.id + n, peptideId: s.peptideId, peptideName: s.peptideName, amount: s.amount, unit: s.unit, takenAt: at.toISOString(), scheduleId: s.id, vialId: n < 5 + i * 4 ? `v${s.id}` : undefined, site: sites[(n + i) % 4] });
    }
  }
  set("fiala:doses:v1", doses.sort((x, y) => y.takenAt.localeCompare(x.takenAt)));
  set("fiala:vials:v1", [
    { id: "va", peptideId: "tesamorelin", peptideName: "Tesamorelin", vialMg: 10, waterMl: 2, mixedOn: key(day(4)), discardAfterDays: 14, finished: false },
    { id: "vb", peptideId: "semaglutide", peptideName: "Semaglutide", vialMg: 5, waterMl: 2, mixedOn: key(day(8)), discardAfterDays: 28, finished: false },
  ]);
  const weights = [83.1, 83.6, 83.4, 84.3, 84.9, 85.2, 86.1, 86.4, 87.2];
  set("fiala:measurements:v1", weights.map((weightKg, i) => ({ id: `m${i}`, date: key(day(i * 7)), weightKg, waistCm: +(90 + i * 0.6).toFixed(1) })));
}

/** The finished picture: a caption over the app's screen in a plain metal frame, running off the bottom edge. */
const picture = (shot, screen, font, { w, h }) => {
  const dark = shot.scheme === "dark";
  const px = (n) => `${(n * w) / 440}px`;
  return `<!doctype html><style>
@font-face { font-family: Jost; src: url(${font}); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: ${w}px; height: ${h}px; overflow: hidden; text-align: center; font-family: Jost; color: ${dark ? "#eef4f3" : "#0e1717"};
  background: ${dark ? "radial-gradient(120% 60% at 50% 42%, #14302c, #050909 75%)" : "linear-gradient(#f4f7f6, #cfd9d7)"}; }
h1 { padding-top: ${px(54)}; font-size: ${px(47)}; line-height: 1.04; font-weight: 300; letter-spacing: -0.025em; }
p { margin: ${px(13)} auto 0; width: ${px(340)}; font-size: ${px(18.5)}; line-height: 1.3; opacity: 0.78; text-wrap: balance; }
div { position: absolute; left: 50%; top: ${px(240)}; width: ${px(364)}; transform: translateX(-50%); padding: ${px(7)}; border-radius: ${px(50)};
  background: ${dark ? "linear-gradient(120deg, #5c6a68, #1b2322 30%, #1b2322 70%, #5c6a68)" : "linear-gradient(120deg, #f7f9f9, #aab5b3 30%, #c9d2d0 70%, #f7f9f9)"};
  box-shadow: 0 ${px(30)} ${px(60)} ${px(-14)} rgb(0 0 0 / ${dark ? 0.8 : 0.35}); }
img { display: block; width: 100%; border-radius: ${px(43)}; }
</style><h1>${shot.title}</h1><p>${shot.text}</p><div><img src="data:image/png;base64,${screen}"></div>`;
};

(async () => {
  const server = http.createServer((req, res) => {
    let file = path.join(DIST, decodeURIComponent(req.url.split("?")[0]));
    if (file.endsWith(path.sep)) file += "index.html";
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { "content-type": TYPES[path.extname(file)] || "text/plain" });
      res.end(err ? "" : data);
    });
  });
  await new Promise((ready) => server.listen(0, ready));
  const base = `http://localhost:${server.address().port}/`;
  const jost = fs.readdirSync(path.join(DIST, "assets")).find((f) => /^jost-latin-wght-normal.*woff2$/.test(f));
  const font = `data:font/woff2;base64,${fs.readFileSync(path.join(DIST, "assets", jost)).toString("base64")}`;
  const browser = await chromium.launch({ args: ["--lang=en-GB"], env: { ...process.env, LANGUAGE: "en_GB" } });

  const capture = async (shot, os) => {
    // A little taller than a phone, so the tab bar falls below the edge of the picture instead of half on it.
    const context = await browser.newContext({ viewport: { width: 402, height: 930 }, deviceScaleFactor: 3, colorScheme: shot.scheme, reducedMotion: "reduce", isMobile: true, hasTouch: true, locale: "en-GB", timezoneId: "Europe/London", serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.clock.install({ time: NOW });
    await page.addInitScript(pretendToBeTheApp, os);
    await page.addInitScript(seed, NOW.getTime());
    await page.goto(base + shot.route);
    await page.evaluate(() => document.fonts.ready);
    await page.clock.runFor(1500);
    const inputs = page.locator("main input:not([type=checkbox])").filter({ visible: true });
    for (const [i, value] of (shot.fill ?? []).entries()) {
      await inputs.nth(i).fill(value);
      await page.clock.runFor(900);
    }
    await page.evaluate(() => {
      document.activeElement?.blur();
      scrollTo(0, 0);
    });
    await page.clock.runFor(900);
    if (shot.from) {
      const top = await page.locator("main").getByText(shot.from, { exact: true }).first().evaluate((e) => e.getBoundingClientRect().top + scrollY);
      await page.evaluate((y) => scrollTo(0, y - 26), top);
      await page.clock.runFor(300);
    }
    if (errors.length) throw new Error(`${shot.file}: ${errors.join("; ")}`);
    const screen = (await page.screenshot()).toString("base64");
    await context.close();
    return screen;
  };

  const compose = async (shot, screen, size) => {
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 3 });
    await page.setContent(picture(shot, screen, font, size));
    await page.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
    fs.mkdirSync(path.join(OUT, size.name), { recursive: true });
    await page.screenshot({ path: path.join(OUT, size.name, `${shot.file}.jpg`), type: "jpeg", quality: 92 });
    await page.close();
  };

  await Promise.all(
    SHOTS.flatMap((shot) =>
      ["ios", "android"].map(async (os) => {
        const screen = await capture(shot, os);
        await Promise.all(SIZES.filter((size) => size.os === os).map((size) => compose(shot, screen, size)));
      }),
    ),
  );
  await browser.close();
  server.close();
  console.log(`${SIZES.length * SHOTS.length} screenshots in ${OUT}`);
})();
