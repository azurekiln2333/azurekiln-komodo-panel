/**
 * Case-insensitive, whitespace-split filtering shared by the terminal
 * command pickers. Ported from `mogh_ui`'s `filterBySplit`, without the
 * dependency.
 */
export function filterOptions<T>(
  items: readonly T[],
  search: string,
  select: (item: T) => string,
): T[] {
  const terms = search
    .toLowerCase()
    .split(" ")
    .map((term) => term.trim())
    .filter((term) => !!term);
  if (!terms.length) return [...items];
  return items.filter((item) => {
    const haystack = select(item).toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
