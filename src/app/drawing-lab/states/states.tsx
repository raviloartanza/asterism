"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/ui/notice";
import { SidePanel } from "@/ui/side-panel";
import * as icons from "@/ui/icons/editor-meanings";
import { StarLine } from "@/ui/star-line";
import { EmptyState, ErrorState } from "@/ui/states";
import "../../editor.css";
import "../../panels.css";

/** A line that fills over and over, to be watched. */
function Working() {
  const [share, setShare] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setShare((was) => (was >= 1 ? 0 : was + 0.02)), 120);
    return () => window.clearInterval(timer);
  }, []);
  return <StarLine name="Making the video" share={share} />;
}

const Part = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <section aria-label={name} className="flex flex-col gap-3">
    <h2 className="text-label">{name}</h2>
    {children}
  </section>
);

export function States() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <h1 className="text-title">States</h1>
      <Part name="Waiting">
        <div className="relative h-64">
          <SidePanel label="Paper" holds="paper" panel="left" side="left" open waiting onFold={() => {}}>
            {null}
          </SidePanel>
        </div>
      </Part>
      <Part name="The line of stars">
        {[0, 0.35, 0.7, 1].map((share) => (
          <div key={share} className="plate p-4">
            <StarLine name="Making the picture" share={share} />
          </div>
        ))}
        <div className="plate p-4">
          <Working />
        </div>
      </Part>
      <Part name="Error">
        <div className="plate">
          <ErrorState action={{ label: "Try again", onPress: () => {} }}>This didn&apos;t load. Check your connection.</ErrorState>
        </div>
      </Part>
      <Part name="Empty">
        <div className="plate">
          <EmptyState icon={icons.stickers}>Your stickers will be here. Cut one from a photo.</EmptyState>
        </div>
      </Part>
      <Part name="Notices">
        <Notice tone="success" onDismiss={() => {}}>
          Saved.
        </Notice>
        <Notice tone="warning" action={{ label: "Undo", onPress: () => {} }} onDismiss={() => {}}>
          Page 5 is removed.
        </Notice>
        <Notice tone="error" onDismiss={() => {}}>
          This browser has no room left. Your last change isn&apos;t saved.
        </Notice>
      </Part>
    </main>
  );
}
