"use client";

/** *Photo* in the properties panel: crop, cut out, another picture in its place, and its description. */
import { useRef, useState } from "react";
import { DESCRIPTION } from "@/book/types";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import { crop, cutOut, replace } from "./icons/open";
import type { PhotoActions } from "./offers";
import { Part } from "./panel-row";
import { ErrorState } from "./states";

/** What a picture input takes: an iPhone hands over a converted picture instead of HEIC. */
export const PICTURES = "image/jpeg,image/png,image/webp";

export function PhotoPart({ actions }: { actions: PhotoActions }) {
  const { item, describe } = actions;
  const chooser = useRef<HTMLInputElement>(null);
  /** One step to take back for all that is typed without leaving the field. */
  const [hold, setHold] = useState<object>({});
  return (
    <Part id="photo" name="Photo">
      <div className="place-row">
        <Button className="px-3" onClick={actions.crop}>
          <Icon cut={crop} />
          Crop
        </Button>
        <Button className="px-3" onClick={actions.cut}>
          <Icon cut={cutOut} />
          Cut out
        </Button>
        <Button className="px-3" busy={actions.replacing} onClick={() => chooser.current?.click()}>
          <Icon cut={replace} />
          Replace
        </Button>
        <input
          ref={chooser}
          type="file"
          accept={PICTURES}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) actions.replace(file);
          }}
        />
      </div>
      {actions.trouble && (
        <ErrorState action={{ label: "Choose another", onPress: () => chooser.current?.click() }}>{actions.trouble}</ErrorState>
      )}
      <label className="description">
        <span>Description</span>
        <textarea
          rows={3}
          maxLength={DESCRIPTION}
          value={item.description}
          aria-describedby="description-hint"
          onChange={(event) => describe(event.target.value, hold)}
          onBlur={() => setHold({})}
        />
      </label>
      <p id="description-hint" className="hint">
        What does it show? For someone who can&apos;t see it.
      </p>
    </Part>
  );
}
