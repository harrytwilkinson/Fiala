import { useEffect, useState, type ReactNode } from "react";
import { BackHead, Sec } from "../components/Calibre";
import { setBodyUnits, useBodyUnits } from "../lib/body";
import { setCurrency, useCurrency } from "../lib/currency";
import { CURRENCIES, type Currency } from "../lib/insights";
import { replayOnboarding } from "../lib/onboarding";
import { isNative } from "../lib/platform";
import { href } from "../lib/router";
import { setTheme, useTheme } from "../lib/theme";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <span>{label}</span>
      {children}
    </div>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <Row label={label}>
      <div className="segmented" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button type="button" key={v} className={v === value ? "active" : ""} aria-pressed={v === value} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </Row>
  );
}

/** Which version is installed, for support questions and for checking the right one goes to the app stores. */
function Version() {
  const [version, setVersion] = useState("");
  useEffect(() => {
    void import("../lib/phone").then((m) => m.appVersion()).then(setVersion, () => {});
  }, []);
  if (!version) return null;
  return (
    <p className="cal-fine">
      Version {version}
      {__FULL__ && ". Test version: don't send this one to the app stores."}
    </p>
  );
}

export function SettingsPage() {
  const theme = useTheme();
  const units = useBodyUnits();
  const currency = useCurrency();
  return (
    <div className="page">
      <BackHead href={href("")} back="Today" title="Settings" />

      <Sec title="Display" panel>
        <Choice label="Appearance" value={theme} options={[["system", "Auto"], ["light", "Light"], ["dark", "Dark"]]} onChange={setTheme} />
      </Sec>

      <Sec title="Units" panel>
        <Choice label="Weight" value={units.weight} options={[["kg", "kg"], ["lb", "lb"], ["st", "st"]]} onChange={(weight) => setBodyUnits({ weight })} />
        <Choice label="Length" value={units.length} options={[["cm", "cm"], ["in", "in"]]} onChange={(length) => setBodyUnits({ length })} />
        <Row label="Currency">
          <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} aria-label="Currency">
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Row>
      </Sec>

      <Sec title="Your data" panel>
        <Row label="Everything stays on this device">
          <a className="pusher" href={href("backup")}>
            Back up
          </a>
        </Row>
      </Sec>

      <Sec title="About" panel>
        <Row label="A quick tour of Fiala">
          <button type="button" className="pusher" onClick={replayOnboarding}>
            Show me
          </button>
        </Row>
        <p className="cal-links set-links">
          <a href="support.html">Help &amp; support</a>
          <a href="privacy.html">Privacy</a>
          {__PLUS__ && <a href="terms.html">Terms</a>}
          <a href={href("glossary")}>Glossary</a>
        </p>
        {isNative && <Version />}
      </Sec>
    </div>
  );
}
