import { App } from "@capacitor/app";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { backStep } from "./back";
import { platform } from "./platform";
import { currentRoute, navigate } from "./router";
import { currentTheme, onThemeChange } from "./theme";

// The phone's own parts around Fiala. Only loaded in the iPhone and Android apps.

/**
 * Before version 140, Android's web view keeps pages clear of the bars, which stay in the phone's own colours.
 * There, light icons for Fiala's dark theme would end up on the phone's light bar.
 */
export const drawsBehindBars = (os: string, userAgent: string) =>
  os === "ios" || Number(/Chrome\/(\d+)/.exec(userAgent)?.[1] ?? 0) >= 140;

/** Keeps the clock and battery icons readable when Fiala's theme isn't the same as the phone's. */
function startBars() {
  if (!drawsBehindBars(platform, navigator.userAgent)) return;
  const phoneIsDark = matchMedia("(prefers-color-scheme: dark)");
  const update = () => {
    const theme = currentTheme();
    const dark = theme === "system" ? phoneIsDark.matches : theme === "dark";
    // Named after the background: Dark means light icons.
    SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  };
  onThemeChange(update);
  phoneIsDark.addEventListener("change", update);
  update();
}

/** Call once at startup in the native app. */
export function startPhone() {
  startBars();
  if (platform !== "android") return; // iPhones have no Back button
  void App.addListener("backButton", ({ canGoBack }) => {
    const step = backStep(currentRoute(), canGoBack);
    if (step === "leave") void App.minimizeApp();
    else if (step === "previous") history.back();
    else if (step === "today") navigate("");
  });
}

/** For example "1.0 (3)": the version, then the number that goes up with every upload to a store. */
export async function appVersion(): Promise<string> {
  const { version, build } = await App.getInfo();
  return `${version} (${build})`;
}
