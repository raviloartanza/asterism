import { Color } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { dyeOf } from "./leather";

const TOKENS: Record<string, number> = { leather: 0x0a2440, "leather-day": 0x0e6a9b, ochre: 0xc89b5b, ivory: 0xf0e8d8 };
const colour = (name: string) => new Color(TOKENS[name]);
const light = ({ r, g, b }: Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe("the dye of the leather", () => {
  it("is the night's leather by night, and the day's by day, told to the same nodes", () => {
    const dye = dyeOf(colour);
    const { dye: own, pale, day } = dye;
    dye.theme(true);
    expect(own.value).toEqual(colour("leather"));
    expect(day.value).toBe(0);
    dye.theme(false);
    expect(dye.dye).toBe(own);
    expect(own.value).toEqual(colour("leather-day"));
    expect(day.value).toBe(1);
    expect(pale.value).toBe(dye.pale.value);
  });

  it.each([true, false])("shows paler where it is worn, night %s", (night) => {
    const dye = dyeOf(colour);
    dye.theme(night);
    expect(light(dye.pale.value)).toBeGreaterThan(light(dye.dye.value) * 1.4);
  });
});
