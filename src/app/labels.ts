/**
 * The labels painter, fetched when a book is first to be shown: it brings the visitor's
 * typefaces with it, which the first page has no use for.
 */
import type { Model } from "@/book/types";

export const paintLabels = async (model: Model, title: string, across: number) =>
  (await import("@/page/label")).paintLabels(model, title, across);
