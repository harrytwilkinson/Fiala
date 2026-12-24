import type { ReactNode } from "react";
import { isNative } from "../lib/platform";
import { TRIAL_DAYS, currentOffer, startTrial, usePendingPurchase, usePlusAccess } from "../lib/plus";
import { href } from "../lib/router";

export const daysLeftText = (days: number) => (days === 1 ? "Last day" : `${days} days left`);

/** Shows its children with Fiala Plus or during the free trial, or a short invitation to unlock it. */
export function PlusGate({ feature, children }: { feature: string; children: ReactNode }) {
  const access = usePlusAccess();
  const pending = usePendingPurchase();
  if (access.state === "owned") return <>{children}</>;
  if (access.state === "trial")
    return (
      <>
        <p className="trial-bar no-print" role="status">
          <span className="cal-label">Free trial · {daysLeftText(access.daysLeft)}</span>
          <a href={href("plus")}>Keep Plus</a>
        </p>
        {children}
      </>
    );
  if (pending)
    return (
      <section className="card plus-upsell">
        <span className="plus-badge">✦ Fiala Plus</span>
        <h2>Your purchase hasn't unlocked yet</h2>
        <p className="cal-p">If you've paid, you don't need to pay again.</p>
        <a className="button" href={href("plus")}>
          Finish unlocking
        </a>
      </section>
    );
  return (
    <section className="card plus-upsell">
      <span className="plus-badge">✦ Fiala Plus</span>
      <h2>{access.trialEnded ? "Your free trial has ended" : `${feature} is part of Fiala Plus`}</h2>
      {access.trialEnded ? (
        <p className="cal-p">
          Your log is untouched and still free to use. Anything you made with Plus is saved too, and comes back if you unlock it for {currentOffer().offer.price}, one-off.
        </p>
      ) : (
        <p className="cal-p">{isNative ? "Fiala Plus" : "A one-off upgrade that"} adds a clinician report, insights, level curves, a cycle planner, dose steps and spend tracking. Everything you use now stays free.</p>
      )}
      {access.canTry ? (
        <>
          <button type="button" className="button" onClick={startTrial}>
            Try free for {TRIAL_DAYS} days
          </button>
          <p className="cal-fine">
            No card and no account, so nothing is charged when it ends. <a href={href("plus")}>What's in Plus</a>
          </p>
        </>
      ) : (
        <a className="button" href={href("plus")}>
          See Fiala Plus
        </a>
      )}
    </section>
  );
}
