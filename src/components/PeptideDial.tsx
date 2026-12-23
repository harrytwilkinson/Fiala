import type { Peptide } from "../data/peptides";
import type { PeptideSequence } from "../data/sequences";
import { EmptyBezel, SequenceExplorer } from "./Sequence";

export interface PeptideDialProps {
  name: string;
  status: Peptide["status"];
  /** Short status wording, e.g. "In trials". */
  badge: string;
  /** Short category name, e.g. "Repair". */
  category: string;
  sequence?: PeptideSequence;
}

/**
 * The head of a peptide's page: its name inside the dial of its own sequence. Takes plain values rather than
 * looking them up, so the website can run it without downloading the whole library.
 */
export function PeptideDial({ name, status, badge, category, sequence }: PeptideDialProps) {
  const header = (
    <>
      <span className={`badge badge-${status}`}>{badge}</span>
      <h1 className={name.length > 22 ? "xs" : name.length > 12 ? "sm" : ""}>{name}</h1>
      <span className="cal-label b">
        {category}
        {sequence ? ` · ${sequence.seq.length} amino acids` : ""}
      </span>
    </>
  );
  return sequence ? <SequenceExplorer sequence={sequence} header={header} /> : <EmptyBezel header={header} />;
}
