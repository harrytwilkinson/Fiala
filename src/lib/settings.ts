import type { BackupSettings } from "./backup";
import { currentBodyUnits, setBodyUnits } from "./body";
import { currentCurrency, setCurrency } from "./currency";
import { CURRENCIES, type Currency } from "./insights";
import { currentFollowing, setFollowing } from "./news";
import { currentTheme, setTheme } from "./theme";

// The choices that travel with a backup, so a new phone doesn't show stones as kilograms or pounds as dollars.

export const currentSettings = (): Required<BackupSettings> => ({ ...currentBodyUnits(), currency: currentCurrency(), theme: currentTheme(), following: currentFollowing() });

/** `all` puts back every choice. Otherwise only followed peptides are added, and this device keeps its own settings. */
export function applySettings(saved: BackupSettings, all: boolean) {
  if (saved.following) setFollowing(all ? saved.following : [...new Set([...currentFollowing(), ...saved.following])]);
  if (!all) return;
  if (saved.weight) setBodyUnits({ weight: saved.weight });
  if (saved.length) setBodyUnits({ length: saved.length });
  if (CURRENCIES.includes(saved.currency as Currency)) setCurrency(saved.currency as Currency);
  if (saved.theme) setTheme(saved.theme);
}
