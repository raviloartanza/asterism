"use client";

/** The frame of the page failed too: the view of an error stands as its own document. */
import { useLayoutEffect } from "react";
import { applySavedTheme } from "@/ui/theme-mode";
import { StoppedView } from "./away-lazy";
import { fontClasses } from "./fonts";
import "./globals.css";

export default function GlobalError() {
  // No script of the first paint runs here: the mode the visitor chose is taken now.
  useLayoutEffect(() => applySavedTheme(), []);
  return (
    <html lang="en" className={fontClasses}>
      <body className="bg-surface font-text text-body text-text antialiased">
        <title>Asterism</title>
        <StoppedView />
      </body>
    </html>
  );
}
