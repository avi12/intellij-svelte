const HOLDER = "AllIcons";
const MIN_WORD = 3;
const WORD = /[\w.]*$/u;

/**
 * The icon names to offer at the caret: the word before it (letters, digits and dots) must be the start of
 * `AllIcons`, or `AllIcons` and what follows, and the names offered are the ones that start with it.
 *
 * @param options - The text, the caret, every icon name and how many to offer at most.
 * @returns Where the word starts and the names, or `null` when the caret is not in an icon name.
 */
export function suggestIconNames<Name extends string>({
  text,
  offset,
  names,
  limit
}: {
  text: string;
  offset: number;
  names: readonly Name[];
  limit: number;
}) {
  const word = WORD.exec(text.slice(0, offset))?.[0] ?? "";
  const isIconWord = word.length >= MIN_WORD && (HOLDER.startsWith(word) || word.startsWith(`${HOLDER}.`));
  if (!isIconWord) {
    return null;
  }

  const matching = names.filter(name => name.startsWith(word));
  return matching.length === 0
    ? null
    : {
        start: offset - word.length,
        names: matching.slice(0, limit)
      };
}
