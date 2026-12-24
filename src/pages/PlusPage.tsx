import { isNative } from "../lib/platform";
import { BackHead } from "../components/Calibre";
import { Icon, type IconName } from "../components/Icon";
import { useEffect, useState, type FormEvent } from "react";
import { daysLeftText } from "../components/PlusGate";
import { formatDateKey, localDateKey } from "../lib/dates";
import { LicenceError, TRIAL_DAYS, claimPurchase, currentOffer, forgetPurchase, hasPlus, plusAvailable, rememberPurchase, removePlus, startTrial, unlockWithCode, usePendingPurchase, usePlus, usePlusAccess } from "../lib/plus";
import { href } from "../lib/router";

const FEATURES: { path: string; icon: IconName; title: string; text: string }[] = [
  { path: "plus/report", icon: "report", title: "Clinician report", text: "A tidy PDF of your doses, schedules, adherence, side effects and weight for any period, ready to print or share at appointments." },
  { path: "plus/insights", icon: "chart", title: "Insights", text: "How consistently you've kept to each schedule, your streaks and missed days, and a timeline of doses, side effects and weight together." },
  { path: "plus/levels", icon: "pulse", title: "Level curves", text: "An estimated rise-and-fall curve for each peptide from its half-life and the doses you log, with now marked." },
  { path: "plus/cycles", icon: "chart", title: "Cycle planner", text: "Plan weeks on and weeks off for each peptide on one timeline, and see where cycles overlap." },
  ...(__FULL__
    ? [{ path: "plus/steps", icon: "report" as IconName, title: "Dose steps", text: "See where you are on your prescribed product's official label schedule, and the earliest the label allows a next step." }]
    : []),
  { path: "plus/spend", icon: "coins", title: "Spend tracker", text: "What you spend each month and the cost of each dose, from the vial costs you enter." },
];

const DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };

export function PlusPage({ sessionId }: { sessionId?: string }) {
  const plus = usePlus();
  const access = usePlusAccess();
  const pending = usePendingPurchase();
  const { offer, next } = currentOffer();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const claim = (id: string) => {
    setBusy(true);
    setMessage(null);
    claimPurchase(id)
      .then(() => setMessage({ tone: "ok", text: "Payment received. Fiala Plus is unlocked. Thank you for supporting Fiala!" }))
      .catch((err) => setMessage({ tone: "error", text: err instanceof LicenceError ? err.message : "Something went wrong. Please try again." }))
      .finally(() => setBusy(false));
  };

  // Coming back from Stripe Checkout, or opening this page with a purchase still waiting: swap it for an unlock code.
  useEffect(() => {
    // Once it's stored here, the reference shouldn't stay in the address or the browser's history.
    if (sessionId && rememberPurchase(sessionId)) history.replaceState(history.state, "", href("plus"));
    const id = sessionId ?? pending;
    if (id && !hasPlus()) claim(id);
  }, [sessionId]);

  const enterCode = (e: FormEvent) => {
    e.preventDefault();
    try {
      unlockWithCode(code);
      setCode("");
      setMessage({ tone: "ok", text: "Fiala Plus is unlocked on this device." });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof LicenceError ? err.message : "That code couldn't be used." });
    }
  };

  const copy = async () => {
    if (!plus) return;
    try {
      await navigator.clipboard.writeText(plus.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ tone: "error", text: "Couldn't copy. Use Email it to me instead." });
    }
  };

  const remove = () => {
    if (!confirm("Remove Fiala Plus from this device? Keep your unlock code so you can add it again.")) return;
    removePlus();
    setMessage({ tone: "ok", text: "Removed from this device." });
  };

  return (
    <div className="page">
      <BackHead href={href("tracker")} back="Track" label={plus ? "Unlocked" : access.state === "trial" ? `Trial · ${daysLeftText(access.daysLeft)}` : undefined} title="Fiala Plus" />
      <p className="cal-p">
        {plus
          ? "Thanks for supporting Fiala. Your Plus features are below."
          : isNative
            ? "Reports, insights and spend tracking for people who want more from their log. Your data still never leaves your phone."
            : "A one-off upgrade for reports, insights and spend tracking. No subscription, no account, and your data still never leaves your phone."}
      </p>

      {busy && (
        <p className="notice" role="status">
          Unlocking Fiala Plus…
        </p>
      )}
      {message && (
        <p className={message.tone === "ok" ? "notice" : "alert danger"} role="status">
          {message.text}
        </p>
      )}

      {!plus && pending && !busy && (
        <section className="card form">
          <h2>Finish unlocking Fiala Plus</h2>
          <p className="small">
            If you've paid, <strong>you don't need to pay again</strong>. Your purchase is remembered on this device, and Fiala tries again each time you open it.
          </p>
          <button type="button" className="button" onClick={() => claim(pending)}>
            Try again
          </button>
          <p className="muted small">
            Still not working? Email <a href="mailto:support@getfiala.com">support@getfiala.com</a> with your Stripe receipt.{" "}
            <button type="button" className="link-button neutral" onClick={() => { forgetPurchase(); setMessage(null); }}>
              I didn't finish paying
            </button>
          </p>
        </section>
      )}

      <ul className="lib-list">
        {FEATURES.map((f) => (
          <li key={f.path}>
            <a className="lib-row plus-feature" href={href(f.path)}>
              <Icon name={f.icon} className="tile-icon" />
              <span className="lib-main">
                <strong>{f.title}</strong>
                <span className="stack-sum">{f.text}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>

      {/* Website only: the app stores require their own billing for anything unlocked inside an app. */}
      {!plus && !pending && !isNative && (
        <section className="card form">
          {plusAvailable() ? (
            <>
              {access.state === "locked" && access.canTry && (
                <>
                  <h2>Try it free for {TRIAL_DAYS} days</h2>
                  <p className="small">No card and no account, so nothing is charged when it ends. Best started once you've logged a few doses, so there's something to see.</p>
                  <button type="button" className="button" onClick={startTrial}>
                    Start free trial
                  </button>
                </>
              )}
              {access.state === "trial" && (
                <p className="small" role="status">
                  <strong>Your free trial is on.</strong> Everything above is open until {formatDateKey(localDateKey(access.endsAt), DATE)}. Nothing is charged when it ends.
                </p>
              )}
              {access.state === "locked" && access.trialEnded && (
                <p className="small">
                  <strong>Your free trial has ended.</strong> Your log is untouched and still free to use. Anything you made with Plus is saved too, and comes back when you unlock it.
                </p>
              )}
              <p className="lead">
                <strong>{offer.price}</strong> <span className="muted small">one-off · yours to keep</span>
              </p>
              {offer.until && next && (
                <p className="small">
                  Launch price until {formatDateKey(offer.until, DATE)}, then {next.price}.
                </p>
              )}
              <a className={access.state === "locked" && access.canTry ? "button secondary" : "button"} href={offer.checkoutUrl}>
                Buy Fiala Plus
              </a>
              <small className="hint">
                Secure checkout by Stripe. After paying you'll come straight back here and Plus unlocks. 14-day refunds; see
                the <a href="terms.html">terms of sale</a>.
              </small>
            </>
          ) : (
            <p>
              <strong>Coming soon.</strong> Fiala Plus isn't on sale yet. Everything else in Fiala is free and stays free.
            </p>
          )}
        </section>
      )}

      {!plus && (
        <form className="card form" onSubmit={enterCode}>
          <h2>Have an unlock code?</h2>
          <p className="muted small">Bought Plus on another device? Paste the code you saved after buying.</p>
          <label>
            <span>Unlock code</span>
            <textarea rows={3} value={code} onChange={(e) => setCode(e.target.value)} placeholder="FIALA1.…" autoComplete="off" spellCheck={false} />
          </label>
          <button className="button secondary" type="submit" disabled={!code.trim()}>
            Unlock
          </button>
        </form>
      )}

      {plus && (
        <section className="card form">
          <h2>Your unlock code</h2>
          <p className="small">
            Keep this safe: it unlocks Plus on your other devices, or this one if you reinstall or clear your browser.
          </p>
          <textarea className="code-box" rows={3} readOnly value={plus.code} aria-label="Your unlock code" onFocus={(e) => e.target.select()} />
          <div className="actions">
            <button type="button" className="button small" onClick={copy}>
              {copied ? "Copied ✓" : "Copy code"}
            </button>
            <a className="button secondary small" href={`mailto:${plus.claim.email ?? ""}?subject=${encodeURIComponent("My Fiala Plus unlock code")}&body=${encodeURIComponent(`Paste this into Fiala Plus to unlock it on another device:\n\n${plus.code}\n\nhttps://getfiala.com/#/plus`)}`}>
              Email it to me
            </a>
          </div>
          <p className="muted small">
            {plus.claim.email ? `Bought with ${plus.claim.email}. ` : ""}Lost it? Email support@getfiala.com with your Stripe receipt.
          </p>
          <button type="button" className="link-button neutral" onClick={remove}>
            Remove from this device
          </button>
        </section>
      )}

      <p className="muted small">
        Questions? <a href="support.html">Help &amp; support</a> · <a href="terms.html">Terms of sale</a> ·{" "}
        <a href="privacy.html">Privacy</a>
      </p>
    </div>
  );
}
