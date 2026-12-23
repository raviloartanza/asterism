import { ThemeModeControl } from "@/ui/theme-mode-control";
import { BlankBook } from "./blank-book";
import { FoldedPaper } from "./folded-paper";
import { NightSky } from "./night-sky";

/** The contact section of the main application, where a problem is reported (FR-01). */
const CONTACT = "https://piloo.site/#contacts";

export default function Page() {
  return (
    <div className="room relative isolate flex min-h-svh flex-col overflow-hidden">
      <NightSky />
      {/* The control arrives with JavaScript: its height is held for it, so nothing moves. */}
      <header className="relative flex min-h-19.5 justify-end p-3 md:min-h-21.5 md:p-4 short-landscape:absolute short-landscape:top-0 short-landscape:right-0 short-landscape:z-10">
        <ThemeModeControl />
      </header>
      <main className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center short-landscape:flex-row short-landscape:gap-8 short-landscape:pt-4">
        <FoldedPaper />
        <div>
          <h1 className="name font-name text-name uppercase">Foldlore</h1>
          <p className="mt-3">Scroll to unfold.</p>
          <BlankBook />
        </div>
      </main>
      <footer className="relative flex justify-center px-3 pt-4 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
        <a
          href={CONTACT}
          className="flex min-h-11 items-center rounded-control border border-border bg-surface-raised px-4 text-label text-text shadow-1 transition-[translate,box-shadow] duration-(--duration-feedback) ease-feedback hover:-translate-y-px hover:shadow-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-0 active:shadow-none motion-reduce:transition-none"
        >
          Report a problem
        </a>
      </footer>
    </div>
  );
}
