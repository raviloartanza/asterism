"use client";

/**
 * What stands in the place of the item bar while a photo is cropped (DESIGN.md, Photos and
 * Mounts, Cropping): the shapes, the slider, "Cancel", and "Done".
 */
import { GoldTile } from "./gold-tile";
import { SHAPES, type Shape } from "@/book/photo";
import { Button } from "./button";
import { Slider } from "./slider";
import { useBarPlace, type Stand } from "./use-bar-place";

/** The steps of the slider from the whole picture to its nearest. */
const STEPS = 200;

const NAMES: Record<Shape, string> = {
  free: "Free",
  taken: "As taken",
  square: "Square",
  upright: "Upright 3:4",
  wide: "Wide 4:3",
};

export function CropPlate({
  shape,
  zoom,
  most,
  stand,
  onShape,
  onZoom,
  onCancel,
  onDone,
}: {
  shape: Shape;
  /** How far the picture is enlarged, from 1, and how far it may be. */
  zoom: number;
  most: number;
  stand: Stand | null;
  onShape: (shape: Shape) => void;
  onZoom: (zoom: number) => void;
  onCancel: () => void;
  onDone: () => void;
}) {
  // On a phone it takes the dock's place (editor.css puts the dock away): it never covers
  // the picture.
  const plate = useBarPlace(stand, "", true);
  return (
    <div
      ref={plate}
      role="group"
      aria-label="Crop"
      data-chrome
      data-controls
      data-crop-plate
      data-item-bar
      data-docked={!stand || undefined}
      className="item-bar crop-plate plate"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      <div role="group" aria-label="Shape" className="crop-shapes">
        <GoldTile />
        {SHAPES.map((one) => (
          <Button
            key={one}
            variant="quiet"
            aria-pressed={shape === one}
            // The picture keeps the keyboard.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onShape(one)}
          >
            {NAMES[one]}
          </Button>
        ))}
      </div>
      <div className="crop-ends">
        {/* Each step of the way enlarges by as much as the one before. */}
        <Slider
          name="Enlarge"
          value={most > 1 ? Math.round((Math.log(Math.min(zoom, most)) / Math.log(most)) * STEPS) : 0}
          min={0}
          max={STEPS}
          step={1}
          rest={0}
          said={(step) => `${Math.round(most ** (step / STEPS) * 100)}%`}
          onChange={(step) => onZoom(most ** (step / STEPS))}
          className="crop-zoom"
        />
        <Button className="px-3" onPointerDown={(event) => event.preventDefault()} onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" className="px-4" onPointerDown={(event) => event.preventDefault()} onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
