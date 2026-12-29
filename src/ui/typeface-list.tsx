/** Every typeface, each named as it is set, in its five groups (DESIGN.md, Typography). */
import { GROUPS, TYPEFACES, type TypefaceId } from "@/book/typefaces";
import { TypeName } from "./type-name";

export function TypefaceList({
  chosen,
  recent = [],
  onChoose,
}: {
  chosen: TypefaceId;
  /** Those last used in this visit, offered on top. */
  recent?: readonly TypefaceId[];
  onChoose: (id: TypefaceId) => void;
}) {
  const group = (name: string, ids: readonly TypefaceId[]) => (
    <div key={name} role="group" aria-label={name} className="typeface-group">
      <p aria-hidden="true">{name}</p>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={TYPEFACES.find((typeface) => typeface.id === id)!.name}
          aria-pressed={id === chosen}
          className="typeface-choice"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onChoose(id)}
        >
          <TypeName id={id} />
        </button>
      ))}
    </div>
  );
  return (
    <div className="typeface-list">
      {recent.length > 0 && group("Last used", recent)}
      {Object.entries(GROUPS).map(([key, name]) =>
        group(
          name,
          TYPEFACES.filter((typeface) => typeface.group === key).map(({ id }) => id),
        ),
      )}
    </div>
  );
}
