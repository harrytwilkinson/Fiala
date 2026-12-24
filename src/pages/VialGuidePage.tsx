import type { ReactNode } from "react";
import { BackHead, Sec } from "../components/Calibre";
import { MixSteps, VialSimulator } from "../components/VialSimulator";
import { guidesFor, vialLabel, type VialGuide } from "../data/vialGuides";
import { href } from "../lib/router";
import { StatusBadge } from "./LibraryPage";

// A converter preset to one peptide and vial size. Like the converter, it never
// suggests a dose: the dose field starts empty and the reader enters their own.
export function VialGuidePage({ guide, simulator }: { guide: VialGuide; simulator?: ReactNode }) {
  const { peptide, vialMg } = guide;
  const label = vialLabel(vialMg);
  const otherSizes = guidesFor(peptide.id).filter((g) => g.id !== guide.id);
  // The approval belongs to the licensed medicine, so an "approved" badge here would vouch for the wrong thing.
  const approved = peptide.status === "approved" || peptide.status === "approved-elsewhere";

  return (
    <div className="page">
      <BackHead href={href("guides")} back="Vial guides" label="Vial guide" title={<>{peptide.name} {label} vial</>} />
      <div className="row wrap">
        {!approved && <StatusBadge peptide={peptide} />}
        <span className="badge">{peptide.category}</span>
      </div>
      <p className="cal-p">
        How much bacteriostatic water to add to a {label} {peptide.name} vial, what each mark on a U-100 insulin syringe holds, and
        how long the vial lasts at your dose.
      </p>
      {approved && (
        <p className="cal-note">
          The approval covers the licensed medicine, not powder vials sold online. Regulators haven't checked those for strength,
          purity or sterility.
        </p>
      )}
      {guide.note && <p className="cal-note">{guide.note}</p>}
      <p className="cal-fine">Enter the dose your clinician has prescribed. This guide only converts units. It doesn't recommend doses.</p>

      {simulator ?? <VialSimulator peptideId={peptide.id} vialMg={vialMg} />}

      <Sec title="How to mix it">
        <MixSteps />
      </Sec>

      <Sec title={<>About {peptide.name}</>}>
        <dl className="spec">
          <div>
            <dt>Taken</dt>
            <dd>{peptide.route}</dd>
          </div>
          <div>
            <dt>Half-life</dt>
            <dd>{peptide.halfLife}</dd>
          </div>
          {peptide.storage && (
            <div>
              <dt>Storage</dt>
              <dd>{peptide.storage}</dd>
            </div>
          )}
        </dl>
        <a className="button secondary small" href={href(`library/${peptide.id}`)}>
          Uses, evidence &amp; side effects
        </a>
      </Sec>

      {otherSizes.length > 0 && (
        <Sec title={<>Other {peptide.name} vial sizes</>}>
          <div className="chips">
            {otherSizes.map((g) => (
              <a key={g.id} className="chip" href={href(`guides/${g.id}`)}>
                {vialLabel(g.vialMg)} vial
              </a>
            ))}
          </div>
        </Sec>
      )}

      <p className="muted small">Double-check every result, and confirm with your pharmacist or clinician if you're unsure.</p>
    </div>
  );
}
