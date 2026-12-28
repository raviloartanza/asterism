/**
 * The colours of the styles, read through a probe in the plate, for what is drawn on a canvas:
 * each premultiplied, as seen over black and over white.
 */
export function inksOf(host: HTMLElement) {
  const probe = document.createElement("span");
  probe.hidden = true;
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const paint = swatch.getContext("2d", { willReadFrequently: true });

  const read = (name: string, into: Float32Array, at: number) => {
    probe.style.color = `var(${name})`;
    const value = getComputedStyle(probe).color;
    const over = (ground: string) => {
      paint!.fillStyle = ground;
      paint!.fillRect(0, 0, 1, 1);
      paint!.fillStyle = value;
      paint!.fillRect(0, 0, 1, 1);
      return paint!.getImageData(0, 0, 1, 1).data;
    };
    const black = over("#000");
    const white = over("#fff");
    for (let channel = 0; channel < 3; channel++) into[at + channel] = black[channel] / 255;
    into[at + 3] = 1 - (white[1] - black[1]) / 255;
  };

  return {
    /** Stands the probe in the plate while `work` reads the colours it needs. */
    reading<Made>(work: () => Made) {
      host.append(probe);
      const made = work();
      probe.remove();
      return made;
    },
    read,
    /** A value of the styles that is no colour, while reading. */
    value: (name: string) => getComputedStyle(probe).getPropertyValue(name),
    /** One colour, the probe standing only while it is read. */
    one(name: string, into: Float32Array, at: number) {
      host.append(probe);
      read(name, into, at);
      probe.remove();
    },
  };
}
