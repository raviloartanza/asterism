/** A token of tokens.css as the page has it. */
export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** A duration token in milliseconds; the built page writes "280ms" as ".28s". */
export const durationOf = (name: string) => {
  const value = token(name);
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000) || 0;
};
