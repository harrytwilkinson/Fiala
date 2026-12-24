import { setTheme, useTheme, type Theme } from "../lib/theme";
import { Segmented } from "./Calibre";

const THEMES: [Theme, string][] = [["system", "Auto"], ["light", "Light"], ["dark", "Dark"]];

/** Light, dark, or whatever the phone or computer is set to. */
export function ThemeSwitch({ wide }: { wide?: boolean }) {
  return <Segmented label="Appearance" value={useTheme()} options={THEMES} onChange={setTheme} wide={wide} />;
}
