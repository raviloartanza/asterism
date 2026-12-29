// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { keepFocus } from "./keep-focus";

let stop = () => {};
afterEach(() => {
  stop();
  document.body.innerHTML = "";
});

const lay = (html: string) => {
  document.body.innerHTML = html;
  stop = keepFocus();
};
const by = (id: string) => document.getElementById(id) as HTMLButtonElement;
const disable = async (id: string) => {
  by(id).focus();
  by(id).disabled = true;
  await Promise.resolve();
};

describe("a button that disables itself (DESIGN.md, Button)", () => {
  it("hands the focus to the one after it, or else the one before", async () => {
    lay(`<div role="group"><button id="a">a</button><button id="b">b</button><button id="c">c</button></div>`);
    await disable("b");
    expect(document.activeElement).toBe(by("c"));
    await disable("c");
    expect(document.activeElement).toBe(by("a"));
  });

  it("looks further out where its own group has none left", async () => {
    lay(`<div role="group"><button id="far">far</button><nav><button id="only">only</button></nav></div>`);
    await disable("only");
    expect(document.activeElement).toBe(by("far"));
  });

  it("leaves the focus alone where the button did not have it", async () => {
    lay(`<div role="group"><button id="a">a</button><button id="b">b</button></div><button id="c">c</button>`);
    by("c").focus();
    by("a").disabled = true;
    await Promise.resolve();
    expect(document.activeElement).toBe(by("c"));
  });
});
