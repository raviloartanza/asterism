/**
 * What was last used in this visit: a new box begins in it, and its typefaces are offered
 * first. The ink and the typeface are kept for the next visit too (docs/ARCHITECTURE.md,
 * Data Model), beside the theme.
 */
import { readColour } from "@/book/schema";
import { FINISHES, type Finish, type Look } from "@/book/types";
import { TYPEFACES, type TypefaceId } from "@/book/typefaces";

const KEY = "asterism.writing";
/** How many typefaces the bar's plate offers first. */
const RECENT = 3;

/** What was kept, read as strictly as a book is: what does not fit is not there. */
function kept(): Partial<Look> {
  try {
    const { typeface, colour, finish } = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
    const read = readColour(colour);
    return {
      ...(TYPEFACES.some(({ id }) => id === typeface) && { typeface: typeface as TypefaceId }),
      ...(read.ok && { colour: read.value }),
      ...(FINISHES.includes(finish as Finish) && { finish: finish as Finish }),
    };
  } catch {
    // Unreadable, or the browser keeps nothing: a visit begins as the first one did.
    return {};
  }
}

export function createVisit() {
  let look = kept();
  let recent: TypefaceId[] = look.typeface ? [look.typeface] : [];
  return {
    look: () => look,
    recent: (): readonly TypefaceId[] => recent,
    use(next: Look) {
      look = next;
      recent = [next.typeface, ...recent.filter((typeface) => typeface !== next.typeface)].slice(0, RECENT);
      try {
        const { typeface, colour, finish } = next;
        localStorage.setItem(KEY, JSON.stringify({ typeface, colour, finish }));
      } catch {
        // No room, or not allowed: the next visit begins as the first one did.
      }
    },
  };
}

const visits = new WeakMap<object, ReturnType<typeof createVisit>>();

/** The visit of one open book's store: it lasts while the store does, across every view of it. */
export function visitOf(store: object) {
  let visit = visits.get(store);
  if (!visit) visits.set(store, (visit = createVisit()));
  return visit;
}
