"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./icons/icon";
import * as icons from "./icons/meanings";
import { setSkyStill, skyStill, watchSkyStill } from "./sky-still";

const onTheServer = () => false;

/**
 * The control that holds the sky still (PRD FR-48): "Sky" in the dock, and on a phone with the
 * book open a line in the overview of pages. Where the sky stands of itself (reduced motion,
 * no WebGL 2) the styles leave it out.
 */
export function SkyHoldControl({ inMenu = false }: { inMenu?: boolean }) {
  const still = useSyncExternalStore(watchSkyStill, skyStill, onTheServer);
  const says = still ? "Let the sky move" : "Hold the sky still";
  return (
    <button
      type="button"
      className={inMenu ? "key sky-hold gap-2 px-3" : "piece sky-hold"}
      data-variant={inMenu ? "plain" : undefined}
      data-piece={inMenu ? undefined : "sky"}
      data-tip={inMenu ? undefined : says}
      aria-label={inMenu ? undefined : says}
      onClick={() => setSkyStill(!still)}
    >
      {/* Both marks: the styles show the right one before the page is taken over. */}
      <span className="sky-hold-pause">
        <Icon of={icons.skyHold} size={inMenu ? 18 : 20} />
      </span>
      <span className="sky-hold-play">
        <Icon of={icons.skyMove} size={inMenu ? 18 : 20} />
      </span>
      {inMenu ? says : <span className="piece-name">Sky</span>}
    </button>
  );
}
