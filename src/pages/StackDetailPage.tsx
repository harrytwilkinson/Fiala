import { BackHead, Sec } from "../components/Calibre";
import { BLEND_LABEL_NOTE, componentName, type Stack } from "../data/stacks";
import { findPeptide } from "../data/peptides";
import { SequenceSigil } from "../components/Sequence";
import { SEQUENCES } from "../data/sequences";
import { href } from "../lib/router";
import { StackBadges } from "./StacksPage";

/** What's in a stack, each linked to its own page. */
export function StackParts({ stack }: { stack: Stack }) {
  return (
    <ul className="lib-list">
      {stack.components.map((c) => {
        const p = findPeptide(c.peptideId);
        const body = (
          <>
            <SequenceSigil sequence={SEQUENCES[c.peptideId]} />
            <span className="lib-main">
              <strong>{p?.name ?? c.peptideId}</strong>
              <span className="lib-alias">{c.role}</span>
            </span>
          </>
        );
        return (
          <li key={c.peptideId}>
            {p ? (
              <a className="lib-row" href={href(`library/${p.id}`)}>
                {body}
              </a>
            ) : (
              <span className="lib-row">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function StackDetailPage({ stack }: { stack: Stack }) {
  return (
    <div className="page">
      <BackHead href={href("stacks")} back="Stacks &amp; blends" title={<>{stack.name}</>} />
      {stack.aliases.length > 0 && <p className="cal-fine">Also known as {stack.aliases.join(", ")}</p>}
      <div className="row wrap">
        <StackBadges stack={stack} />
      </div>
      <p className="cal-p">{stack.summary}</p>

      <Sec title="What's in it">
        <StackParts stack={stack} />
      </Sec>

      {stack.exampleVial && (
        <Sec title="Typical vial label">
          <p className="cal-p">
            {stack.exampleVial.totalMg} mg:{" "}
            {stack.exampleVial.contents.map((c) => `${c.mg} mg ${componentName(c.peptideId)}`).join(", ")}
          </p>
          <p className="cal-fine">{BLEND_LABEL_NOTE}</p>
          {__CONVERTER__ && (
            <a className="button secondary small" href={href("calculator", { blend: stack.id })}>
              Open in the blend converter
            </a>
          )}
        </Sec>
      )}

      <Sec title="Why people combine them">
        <p className="cal-p">{stack.whyCombined}</p>
      </Sec>

      <Sec title="Strength of evidence">
        <p className="cal-p">{stack.evidence}</p>
      </Sec>

      <Sec title="Risks">
        <ul className="cal-list">
          {stack.risks.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Sec>

      <Sec title="Regulatory status">
        <p className="cal-p">{stack.regulatory}</p>
      </Sec>

      <div className="cal-cta">
        <a className="button" href={href("tracker", { peptide: `stack:${stack.id}` })}>
          Log a dose
        </a>
        <a className="button secondary" href={href("tracker/schedules", { peptide: `stack:${stack.id}` })}>
          Create schedule
        </a>
      </div>

      <p className="cal-fine">
        Educational information only, not medical advice. Talk to a qualified clinician before starting, stopping or
        changing any treatment.
      </p>
    </div>
  );
}
