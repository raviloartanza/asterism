"use client";

/** *Photo* in the properties panel: crop, cut out, another picture in its place, and its description. */
import { useRef } from "react";
import { Button } from "./button";
import { DescriptionField } from "./description-field";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import type { PhotoActions } from "./offers";
import { Part } from "./panel-row";
import { ErrorState } from "./states";

/** What a picture input takes: an iPhone hands over a converted picture instead of HEIC. */
export const PICTURES = "image/jpeg,image/png,image/webp";

export function PhotoPart({ actions }: { actions: PhotoActions }) {
  const { item, describe } = actions;
  const chooser = useRef<HTMLInputElement>(null);
  return (
    <Part id="photo">
      <div className="place-row">
        <Button className="px-3" onClick={actions.crop}>
          <Icon of={icons.crop} />
          Crop
        </Button>
        <Button className="px-3" onClick={actions.cut}>
          <Icon of={icons.cutOut} />
          Cut out
        </Button>
        <Button className="px-3" busy={actions.replacing} onClick={() => chooser.current?.click()}>
          <Icon of={icons.replace} />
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
      <DescriptionField value={item.description} describe={describe} />
    </Part>
  );
}
