// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TitleField } from "./title-field";

afterEach(cleanup);

const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });
const nothing = () => {};

describe("the title field", () => {
  it("asks for nothing until it is used, and takes no more than 60 characters", () => {
    render(<TitleField title="" onRename={nothing} onDone={nothing} />);
    expect(field().value).toBe("");
    expect(field().placeholder).toBe("Give it a title");
    expect(field().maxLength).toBe(60);
    expect(document.activeElement).toBe(document.body);
  });

  it("keeps what is typed as it is typed while it is being written, and tells of every change", () => {
    const onRename = vi.fn();
    const { rerender } = render(<TitleField title="" onRename={onRename} onDone={nothing} />);
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "Summer " } });
    expect(onRename).toHaveBeenLastCalledWith("Summer ");
    // The book holds it tidied, and the space being typed is not taken away.
    rerender(<TitleField title="Summer" onRename={onRename} onDone={nothing} />);
    expect(field().value).toBe("Summer ");
  });

  it("shows the title as the book holds it once it is left, and says so", () => {
    const onDone = vi.fn();
    const { rerender } = render(<TitleField title="" onRename={nothing} onDone={onDone} />);
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "Summer " } });
    rerender(<TitleField title="Summer" onRename={nothing} onDone={onDone} />);
    fireEvent.blur(field());
    expect(field().value).toBe("Summer");
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("is left by Enter", () => {
    render(<TitleField title="Summer" onRename={nothing} onDone={nothing} />);
    field().focus();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(document.activeElement).toBe(document.body);
  });

  it("can be told to take no writing", () => {
    render(<TitleField title="" disabled onRename={nothing} onDone={nothing} />);
    expect(field().disabled).toBe(true);
  });
});
