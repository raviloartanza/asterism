"use client";

/**
 * The views in place of the page, fetched when one is shown: the closed book loads none of
 * them. Where even that fetch fails, the sentence and a way on still stand.
 */
import { lazy, Suspense, type ComponentType } from "react";

const STOPPED = "This page stopped working. Nothing was deleted.";
const LOST = "There's no page here.";

const plain = (says: string, way: string, to: string) =>
  function Plain() {
    return (
      <main className="closed-stage">
        <p className="joining-line" role="alert">
          {says} <a href={to}>{way}</a>
        </p>
      </main>
    );
  };

/** React's own loading, not the framework's, whose code every page would carry three times. */
function fetched(load: () => Promise<ComponentType>) {
  const View = lazy(async () => ({ default: await load() }));
  return function Fetched() {
    return (
      <Suspense>
        <View />
      </Suspense>
    );
  };
}

export const StoppedView = fetched(() =>
  import("./error-view").then(
    ({ ErrorView }) =>
      function Stopped() {
        return <ErrorView says={STOPPED} />;
      },
    // An address left empty is the page's own.
    () => plain(STOPPED, "Reload", ""),
  ),
);

export const LostView = fetched(() =>
  import("./not-found-view").then(
    ({ NotFoundView }) =>
      function Lost() {
        return <NotFoundView says={LOST} />;
      },
    () => plain(LOST, "Back to your book", "/"),
  ),
);
