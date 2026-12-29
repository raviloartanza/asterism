"use client";

/**
 * *Style*: the eight ready styles, each shown as "Clear skies" set in it on a scrap of paper
 * (DESIGN.md, Ready Styles). The scraps are one picture (npm run scraps).
 */
import { useState, type CSSProperties } from "react";
import { READY_STYLES } from "@/book/styles";
import { TYPEFACES } from "@/book/typefaces";
import type { ItemActions } from "./offers";
import { Part } from "./panel-row";

export function StylePart({ actions }: { actions: ItemActions }) {
  const [missing, setMissing] = useState<string | null>(null);
  const { item } = actions;
  return (
    <Part id="style" name="Style">
      <div className="scraps">
        {READY_STYLES.map(({ id, name, look }, at) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            data-tip={name}
            aria-pressed={Object.entries(look).every(([key, value]) => item[key as keyof typeof look] === value)}
            className="scrap"
            style={{ "--scrap": at } as CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={async () => {
              const there = await actions.wear(look);
              setMissing(there ? null : TYPEFACES.find((typeface) => typeface.id === look.typeface)!.name);
            }}
          />
        ))}
      </div>
      {missing && (
        <p role="alert" className="panel-note">
          Couldn’t fetch {missing}. Check the connection and try again.
        </p>
      )}
    </Part>
  );
}
