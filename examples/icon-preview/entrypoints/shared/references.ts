// What in a file names an icon or an image: the one place the editor features agree on, so the inlay, the hover and
// the completion never disagree about what a reference is.

export const ReferenceKind = {
  ICON: "icon",
  IMAGE: "image"
} as const;

/** One of `ReferenceKind`'s values. */
type ReferenceKind = (typeof ReferenceKind)[keyof typeof ReferenceKind];

/** A place in a file that names a picture; `start` and `end` cover the name without its quotes. */
export interface Reference {
  kind: ReferenceKind;
  start: number;
  end: number;
  value: string;
}

const ICON_NAME = /\bAllIcons(?:\.[A-Za-z_]\w*){2,}/gu;
// A quoted string that stays on its line; the escapes are skipped over so an escaped quote does not end it
const QUOTED = /(?<quote>["'`])(?<content>(?:\\.|(?!\k<quote>)[^\\\n])*)\k<quote>/gu;
const IMAGE_EXTENSION = /\.(?:svg|png|gif|jpe?g|webp)(?:[?#]\S*)?$/iu;
const SCHEME = /^[a-z][a-z\d+.-]+:/iu;
const ALLOWED_SCHEME = /^(?:https?|file):/iu;
const WHITESPACE = /\s/u;
const QUOTE = /["'`]/u;
const TEMPLATE_EXPRESSION = "${";

/**
 * Whether a string value names an image to load: it ends in an image extension, so no string is fetched or read
 * merely for looking like a link.
 *
 * @param value - The text between the quotes.
 * @returns Whether to try it.
 */
function isImageLocation(value: string) {
  const hasSpace = WHITESPACE.test(value);
  const hasTemplate = value.includes(TEMPLATE_EXPRESSION);
  const isSchemeAllowed = !SCHEME.test(value) || ALLOWED_SCHEME.test(value);
  return !hasSpace && !hasTemplate && isSchemeAllowed && IMAGE_EXTENSION.test(value);
}

/**
 * Every icon name and image location in a text, in order.
 *
 * @example
 * findReferences('icon: "AllIcons.Actions.Copy", logo: "assets/logo.svg"'); // an icon, then an image
 *
 * @param text - The whole file.
 * @returns The references.
 */
export function findReferences(text: string) {
  const references: Reference[] = [];
  for (const { index, 0: value } of text.matchAll(ICON_NAME)) {
    references.push({
      kind: ReferenceKind.ICON,
      start: index,
      end: index + value.length,
      value
    });
  }

  for (const match of text.matchAll(QUOTED)) {
    const value = match.groups?.["content"] ?? "";
    if (isImageLocation(value)) {
      const start = match.index + 1;
      references.push({
        kind: ReferenceKind.IMAGE,
        start,
        end: start + value.length,
        value
      });
    }
  }

  return references.toSorted((first, second) => first.start - second.start);
}

/**
 * Where the picture goes for a reference: after the closing quote when the name is quoted, else right after it.
 *
 * @param options - The text and the reference.
 * @returns An offset in the text.
 */
export function inlayOffset({ text, reference }: { text: string; reference: Reference }) {
  const isQuoted = QUOTE.test(text[reference.end] ?? "") && QUOTE.test(text[reference.start - 1] ?? "");
  return isQuoted ? reference.end + 1 : reference.end;
}

/**
 * The reference the offset is inside or at the edge of.
 *
 * @param options - The references and the offset.
 * @returns The reference, or `undefined`.
 */
export function referenceAt({ references, offset }: { references: readonly Reference[]; offset: number }) {
  return references.find(({ start, end }) => offset >= start && offset <= end);
}
