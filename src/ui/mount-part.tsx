"use client";

/** *Mount* in a photo's properties panel. */
import { MountChoice } from "./mount-choice";
import type { PhotoActions } from "./offers";
import { Part } from "./panel-row";

export function MountPart({ actions }: { actions: PhotoActions }) {
  return (
    <Part id="mount" name="Mount">
      <MountChoice actions={actions} />
    </Part>
  );
}
