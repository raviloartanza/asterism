/**
 * What was last used in this visit: a new box begins in it, and its typefaces are offered
 * first. The ink and the typeface are handed on to be kept for the next visit too
 * (docs/ARCHITECTURE.md, Data Model).
 */
import { readColour } from "@/book/schema";
import { FINISHES, MOUNTS, type Finish, type Look, type Mount } from "@/book/types";
import { TYPEFACES, type TypefaceId } from "@/book/typefaces";

/** How many typefaces the bar's plate offers first. */
const RECENT = 3;

export type Kept = Partial<Pick<Look, "typeface" | "colour" | "finish"> & { mount: Mount }>;

/** What was kept, read as strictly as a book is: what does not fit is not there. */
function read(value: unknown): Kept {
  const { typeface, colour, finish, mount } = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const ink = readColour(colour);
  return {
    ...(TYPEFACES.some(({ id }) => id === typeface) && { typeface: typeface as TypefaceId }),
    ...(ink.ok && { colour: ink.value }),
    ...(FINISHES.includes(finish as Finish) && { finish: finish as Finish }),
    ...(MOUNTS.includes(mount as Mount) && { mount: mount as Mount }),
  };
}

export function createVisit() {
  let look: Partial<Look> = {};
  /** A new photo takes the mount that was last picked, at first the white border. */
  let mount: Mount | undefined;
  let recent: TypefaceId[] = [];
  let keep: ((kept: Kept) => void) | null = null;
  let said = "";
  const now = (): Kept => {
    const { typeface, colour, finish } = look;
    return { typeface, colour, finish, mount };
  };
  const tell = () => {
    // A size or a slider changes neither: nothing is written for it.
    if (said === (said = JSON.stringify(now()))) return;
    keep?.(now());
  };
  return {
    look: () => look,
    mount: (): Mount => mount ?? "border",
    recent: (): readonly TypefaceId[] => recent,
    /** What an earlier visit kept, and where what is used from here on goes. Told once. */
    from(value: unknown, save: (kept: Kept) => void) {
      if (keep) return;
      keep = save;
      const { mount: kept, ...rest } = read(value);
      look = rest;
      mount = kept;
      recent = look.typeface ? [look.typeface] : [];
      said = JSON.stringify(now());
    },
    use(next: Look) {
      look = next;
      recent = [next.typeface, ...recent.filter((typeface) => typeface !== next.typeface)].slice(0, RECENT);
      tell();
    },
    useMount(next: Mount) {
      mount = next;
      tell();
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
