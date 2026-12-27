"use client";

/**
 * The tools of the open book (DESIGN.md, Layout: Tools), at its lower edge. Only tools that
 * work stand on it; more join as they are built. The one in use is gold.
 */
import type { LucideIcon } from "lucide-react";
import type { KeyboardEvent } from "react";

export type Tool = {
  id: string;
  label: string;
  Icon: LucideIcon;
  /** Given for a tool that stays in use until it is put away. */
  pressed?: boolean;
  onPress: () => void;
};

/** The arrows go along a toolbar as well as the Tab key (WAI-ARIA, Toolbar). */
function along(event: KeyboardEvent<HTMLDivElement>) {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!by) return;
  const tools = [...event.currentTarget.querySelectorAll("button")];
  const next = tools[(tools.indexOf(event.target as HTMLButtonElement) + by + tools.length) % tools.length];
  event.preventDefault();
  next?.focus();
}

export function ToolStrip({ tools }: { tools: Tool[] }) {
  return (
    <div role="toolbar" aria-label="Tools" data-controls data-chrome className="tool-strip plate" onKeyDown={along}>
      {tools.map(({ id, label, Icon, pressed, onPress }) => (
        <button
          key={id}
          type="button"
          data-tool={id}
          aria-pressed={pressed}
          className="tool"
          onClick={onPress}
        >
          <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
