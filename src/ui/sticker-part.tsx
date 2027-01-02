"use client";

/** *Sticker* in the properties panel: the name of a cut-out, and whether "My stickers" keeps it. */
import { useState } from "react";
import { CUTOUT_NAME } from "@/book/types";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import type { StickerActions } from "./offers";
import { Part } from "./panel-row";

export function StickerPart({ actions }: { actions: StickerActions }) {
  const { name, kept, rename, keep } = actions;
  /** One step to take back for all that is typed without leaving the field. */
  const [hold, setHold] = useState<object>({});
  return (
    <Part id="sticker">
      <label className="description">
        <span>Name</span>
        <input
          className="text-field"
          maxLength={CUTOUT_NAME}
          value={name}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => rename(event.target.value, hold)}
          onBlur={() => setHold({})}
        />
      </label>
      <Button className="keep-piece px-3" aria-pressed={kept} onClick={() => keep(!kept)}>
        <span className="keep-mark" aria-hidden="true">
          {kept && <Icon of={icons.done} />}
        </span>
        Keep in My stickers
      </Button>
    </Part>
  );
}
