"use client";

/** The Paper panel (PRD FR-16): five papers in four colours, shown as pieces of the real paper. */
import { PAPER_KINDS, PAPER_TONES, type Paper } from "@/book/types";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { PaperPiece } from "./paper-piece";

const KINDS: Record<Paper["kind"], string> = {
  plain: "Plain",
  textured: "Textured",
  lined: "Lined",
  squared: "Squared",
  dotted: "Dotted",
};
const TONES: Record<Paper["tone"], string> = { white: "White", cream: "Cream", grey: "Grey", black: "Black" };

function Piece(props: { name: string; paper: Paper; chosen: boolean; tall?: boolean; onChoose: () => void }) {
  const { name, paper, chosen, tall, onChoose } = props;
  return (
    <button type="button" aria-label={name} data-tip={name} aria-pressed={chosen} className="paper-choice" onClick={onChoose}>
      <PaperPiece paper={paper} tall={tall} />
      {chosen && (
        <span className="paper-chosen" aria-hidden="true">
          <Icon of={icons.done} size={16} />
        </span>
      )}
    </button>
  );
}

export function PaperPanel({
  paper,
  onPaper,
  onAll,
}: {
  /** The paper of the page the panel acts on. */
  paper: Paper;
  onPaper: (paper: Paper) => void;
  onAll: () => void;
}) {
  return (
    <>
      <div role="group" aria-label="Paper" className="paper-choices" data-rises>
        {PAPER_KINDS.map((kind) => (
          <Piece
            key={kind}
            name={`${KINDS[kind]} paper`}
            paper={{ kind, tone: paper.tone }}
            chosen={kind === paper.kind}
            tall
            onChoose={() => onPaper({ ...paper, kind })}
          />
        ))}
      </div>
      <div role="group" aria-label="Colour" className="paper-choices paper-tones" data-rises>
        {PAPER_TONES.map((tone) => (
          <Piece
            key={tone}
            name={`${TONES[tone]} colour`}
            paper={{ kind: paper.kind, tone }}
            chosen={tone === paper.tone}
            onChoose={() => onPaper({ ...paper, tone })}
          />
        ))}
      </div>
      <Button className="paper-all px-4" onClick={onAll}>
        Use for all pages
      </Button>
    </>
  );
}
