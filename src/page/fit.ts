/**
 * A text box stops at the bottom of the page (PRD FR-11). Of what was just typed or pasted,
 * this keeps as much as still fits, leaves the text after it where it was, and gives back the rest.
 */
export function longestThatFits(
  before: string,
  after: string,
  fits: (text: string) => boolean,
): { text: string; caret: number; rest: string } {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  const inserted = Array.from(after.slice(start, after.length - end));
  const tail = after.slice(after.length - end);
  const head = after.slice(0, start);
  const made = (count: number) => {
    const added = inserted.slice(0, count).join("");
    return { text: head + added + tail, caret: head.length + added.length, rest: inserted.slice(count).join("") };
  };

  // Taking text away is always allowed.
  if (inserted.length === 0 || fits(after)) return { text: after, caret: after.length - end, rest: "" };
  let most = 0;
  let above = inserted.length;
  while (above - most > 1) {
    const middle = (most + above) >> 1;
    if (fits(made(middle).text)) most = middle;
    else above = middle;
  }
  return made(most);
}
