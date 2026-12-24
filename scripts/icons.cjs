// Draws Fiala's icon and launch screens once and writes every size the website, apps and Google Play need.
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
  dark: { ink: "#eaf3f1", dim: "#5f7673", lume: "#7cf5e0", lume2: "#2dd4bf", amber: "#ffb454", face: "#070c0d", glass: "rgba(231,239,237,.07)", glow: 0.6, bg1: "#14272a", bg2: "#05090a" },
  light: { ink: "#0e1717", dim: "#8c9b98", lume: "#0a7f72", lume2: "#0fa797", amber: "#d96a08", face: "#dfe6e4", glass: "rgba(14,23,23,.04)", glow: 0.22, bg1: "#f6f9f8", bg2: "#d3dbd9" },
};

const BODY = "M364 398 q0 -46 46 -46 h204 q46 0 46 46 v352 a78 78 0 0 1 -78 78 h-140 a78 78 0 0 1 -78 -78 z";

/** A vial with engraved graduations and an amber hand marking the level. Drawn on a 1024 grid. */
function vial(t) {
  const graduations = Array.from({ length: 7 }, (_, i) => {
    const y = 434 + i * 52;
    const under = i > 2; // below the surface
    return `<line x1="${i % 2 ? 604 : 584}" x2="634" y1="${y}" y2="${y}" stroke="${under ? t.face : t.ink}" stroke-width="11" stroke-linecap="round" opacity="${under ? 0.55 : 0.75}"/>`;
  }).join("");
  return `<g filter="url(#glow)" opacity="${t.glow}"><rect x="384" y="580" width="256" height="240" rx="60" fill="${t.lume}"/></g>
<path d="${BODY}" fill="${t.glass}"/><g clip-path="url(#body)"><rect x="350" y="564" width="330" height="280" fill="url(#liquid)"/></g>${graduations}
<path d="${BODY}" fill="none" stroke="${t.ink}" stroke-width="28"/>
<rect x="432" y="276" width="160" height="66" fill="${t.ink}"/><rect x="380" y="152" width="264" height="116" rx="24" fill="${t.ink}"/><rect x="380" y="204" width="264" height="13" fill="${t.dim}" opacity=".7"/>
<g filter="url(#shadow)"><line x1="512" y1="564" x2="212" y2="564" stroke="${t.amber}" stroke-width="30" stroke-linecap="round"/><circle cx="512" cy="564" r="42" fill="${t.amber}"/><circle cx="512" cy="564" r="15" fill="${t.face}"/></g>`;
}

/** background: "square" fills the canvas, "rounded" and "circle" clip it, null leaves it clear. scale sizes the vial. */
function svg(theme, background, scale = 1) {
  const t = THEMES[theme];
  const back = { square: `<rect width="1024" height="1024" fill="url(#back)"/>`, rounded: `<rect width="1024" height="1024" rx="230" fill="url(#back)"/>`, circle: `<circle cx="512" cy="512" r="512" fill="url(#back)"/>` }[background] ?? "";
  const mark = scale === 0 ? "" : scale === 1 ? vial(t) : `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${vial(t)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>
<radialGradient id="back" cx=".5" cy=".18" r=".95"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></radialGradient>
<linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.lume}"/><stop offset="1" stop-color="${t.lume2}"/></linearGradient>
<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000" flood-opacity=".45"/></filter>
<filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="26"/></filter>
<clipPath id="body"><path d="${BODY}"/></clipPath></defs>
${back}${mark}
</svg>
`;
}

const JOST = path.join(ROOT, "node_modules/@fontsource-variable/jost/files/jost-latin-wght-normal.woff2");
const FONT = `@font-face{font-family:Jost;src:url(data:font/woff2;base64,${fs.readFileSync(JOST).toString("base64")});font-weight:100 900}`;

/** The vial over the name. Sizes are shares of `u`, the width of a phone screen. */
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
  await icon("public/icons/maskable-512.png", 512, "square"); // phones may crop this to a circle 80% wide, which the vial fits inside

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
    await icon(`${mipmap}_round.png`, 48 * x, "circle");
    await icon(`${mipmap}_background.png`, 108 * x, "square", 0);
    await icon(`${mipmap}_foreground.png`, 108 * x, null, 72 / 108); // phones show the middle 72 of 108
    if (x < 1) continue;
    for (const theme of ["light", "dark"]) await shoot(`${RES}/drawable-${theme === "dark" ? "night-" : ""}${density}/splash_mark.png`, 280 * x, 330 * x, lockup(theme, 412 * x), true);
  }

  // The card shown when a Fiala link is shared
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto(`file://${path.join(ROOT, "scripts/og-image.html")}`);
  await page.$eval(".mark", (el, mark) => { el.innerHTML = mark; }, svg("dark", null));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, "public/og-image.png") });

  // The banner Google Play shows above the screenshots
  const t = THEMES.dark;
  await shoot("app-store/feature-graphic.png", 1024, 500, `<div style="position:relative;width:100%;height:100%;color:${t.ink};background:radial-gradient(80% 120% at 72% 35%,#1b3a3c,#0b1516 75%)">
<div style="position:absolute;right:70px;top:-10px;width:520px;height:520px">${svg("dark", null)}</div>
<p style="position:absolute;left:84px;top:150px;font:400 58px/1 Jost;letter-spacing:.42em">FIALA</p>
<p style="position:absolute;left:84px;top:236px;font:300 46px/1.18 Jost">Your day<br>on one dial</p></div>`);
  await browser.close();
})();
