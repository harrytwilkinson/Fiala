// Draws Fiala's icon and launch screens once and writes every size the website and apps need.
// Needs Playwright, which isn't one of the project's packages:
//   NODE_PATH=$(npm root -g) node scripts/icons.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const RES = "android/app/src/main/res";
const IOS = "ios/App/App/Assets.xcassets";
// The Calibre colours from src/styles.css: graphite or silver, one lume accent, an amber hand.
const THEMES = {
  dark: { ink: "#eaf3f1", lume: "#7cf5e0", lume2: "#2dd4bf", amber: "#ffb454", face1: "#18292a", face2: "#070c0d", bg1: "#14272a", bg2: "#05090a", rim: ["#8fa5a2", "#22302f", "#5b706d", "#121b1b", "#7f9592"] },
  light: { ink: "#0e1717", lume: "#0a7f72", lume2: "#0fa797", amber: "#d96a08", face1: "#ffffff", face2: "#dfe6e4", bg1: "#f6f9f8", bg2: "#d3dbd9", rim: ["#ffffff", "#9fadaa", "#e9efed", "#8b9a97", "#f7faf9"] },
};

const line = (r1, r2, deg, width, colour, opacity = 1) => {
  const a = ((deg - 90) * Math.PI) / 180;
  const at = (r) => [(512 + r * Math.cos(a)).toFixed(1), (512 + r * Math.sin(a)).toFixed(1)];
  const [x1, y1] = at(r1);
  const [x2, y2] = at(r2);
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"/>`;
};

/** The "Level" dial: liquid rising inside a watch face, with the amber hand from Today. Drawn on a 1024 grid. */
function dial(t) {
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const quarter = i % 6 === 0;
    const under = i > 6 && i < 18; // below the surface, so engraved rather than printed
    return line(quarter ? 300 : 318, 344, i * 15, quarter ? 20 : 11, under ? t.face2 : t.ink, under ? 0.6 : quarter ? 0.95 : 0.55);
  }).join("");
  return `<circle cx="512" cy="512" r="424" fill="url(#rim)"/><circle cx="512" cy="512" r="386" fill="url(#face)"/>
<g clip-path="url(#glass)"><path d="M100 548 Q306 486 512 548 T924 548 V930 H100 Z" fill="url(#liquid)"/><path d="M100 592 Q306 660 512 592 T924 592 V930 H100 Z" fill="${t.face2}" opacity=".12"/></g>
${ticks}
<g filter="url(#shadow)">${line(-80, 290, 42, 30, t.amber)}</g><circle cx="512" cy="512" r="44" fill="${t.amber}"/><circle cx="512" cy="512" r="16" fill="${t.face2}"/>`;
}

/** background: "square" fills the canvas, "rounded" and "circle" clip it, null leaves it clear. scale sizes the dial. */
function svg(theme, background, scale = 1) {
  const t = THEMES[theme];
  const back = { square: `<rect width="1024" height="1024" fill="url(#back)"/>`, rounded: `<rect width="1024" height="1024" rx="230" fill="url(#back)"/>`, circle: `<circle cx="512" cy="512" r="512" fill="url(#back)"/>` }[background] ?? "";
  const mark = scale === 0 ? "" : scale === 1 ? dial(t) : `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${dial(t)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>
<radialGradient id="back" cx=".5" cy=".18" r=".95"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></radialGradient>
<radialGradient id="face" cx=".5" cy=".25" r=".85"><stop offset="0" stop-color="${t.face1}"/><stop offset="1" stop-color="${t.face2}"/></radialGradient>
<linearGradient id="rim" x1=".1" y1="0" x2=".9" y2="1">${t.rim.map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`).join("")}</linearGradient>
<linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.lume}"/><stop offset="1" stop-color="${t.lume2}"/></linearGradient>
<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000" flood-opacity=".45"/></filter>
<clipPath id="glass"><circle cx="512" cy="512" r="386"/></clipPath></defs>
${back}${mark}
</svg>
`;
}

const JOST = path.join(ROOT, "node_modules/@fontsource-variable/jost/files/jost-latin-wght-normal.woff2");
const FONT = `@font-face{font-family:Jost;src:url(data:font/woff2;base64,${fs.readFileSync(JOST).toString("base64")});font-weight:100 900}`;

/** The dial over the name. Sizes are shares of `u`, the width of a phone screen. */
const lockup = (theme, u) => `<div style="display:flex;flex-direction:column;align-items:center;color:${THEMES[theme].ink}">
<div style="width:${0.62 * u}px;height:${0.62 * u}px">${svg(theme, null)}</div>
<p style="margin:${0.03 * u}px -.46em 0 0;font:400 ${0.098 * u}px/1.45 Jost;letter-spacing:.46em">FIALA</p></div>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const shoot = async (file, width, height, body, clear = false) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>${FONT}*{margin:0}svg{display:block;width:100%;height:100%}body{width:${width}px;height:${height}px;overflow:hidden}</style>${body}`);
    await page.evaluate(() => document.fonts.ready);
    const out = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out, omitBackground: clear, ...(out.endsWith(".jpg") && { quality: 92 }) });
  };
  const icon = (file, size, background, scale, theme = "dark") => shoot(file, size, size, svg(theme, background, scale), background !== "square");

  // Website
  fs.writeFileSync(path.join(ROOT, "public/fiala.svg"), svg("dark", "rounded"));
  await icon("public/icons/apple-touch-icon.png", 180, "square");
  await icon("public/icons/icon-192.png", 192, "square");
  await icon("public/icons/icon-512.png", 512, "square");
  await icon("public/icons/maskable-512.png", 512, "square", 0.9); // phones may crop these to the middle 80%

  // iPhone: one icon, and a square launch picture (JPEG, to keep the app small) that the phone crops at the sides
  await icon(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, "square");
  for (const scale of [1, 2, 3]) {
    const side = 956 * scale; // the tallest iPhone, in points
    for (const theme of ["light", "dark"]) {
      const t = THEMES[theme];
      const body = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(55.2% 60% at 50% 12%,${t.bg1},${t.bg2})">${lockup(theme, 0.46 * side)}</div>`;
      await shoot(`${IOS}/Splash.imageset/splash@${scale}x${theme === "dark" ? "-dark" : ""}.jpg`, side, side, body);
    }
  }

  // Android: icons up to Android 7, the two layers newer versions use, and the launch screen's centrepiece
  for (const [density, x] of [["ldpi", 0.75], ["mdpi", 1], ["hdpi", 1.5], ["xhdpi", 2], ["xxhdpi", 3], ["xxxhdpi", 4]]) {
    const mipmap = `${RES}/mipmap-${density}/ic_launcher`;
    await icon(`${mipmap}.png`, 48 * x, "rounded");
    await icon(`${mipmap}_round.png`, 48 * x, "circle", 1.06);
    await icon(`${mipmap}_background.png`, 108 * x, "square", 0);
    await icon(`${mipmap}_foreground.png`, 108 * x, null, 72 / 108); // phones show the middle 72 of 108
    if (x < 1) continue;
    for (const theme of ["light", "dark"]) await shoot(`${RES}/drawable-${theme === "dark" ? "night-" : ""}${density}/splash_mark.png`, 280 * x, 330 * x, lockup(theme, 412 * x), true);
  }

  // The card shown when a Fiala link is shared
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(`file://${path.join(ROOT, "scripts/og-image.html")}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, "public/og-image.png") });
  await browser.close();
})();
