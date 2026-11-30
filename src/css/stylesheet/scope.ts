import { splitList } from "#src/css/selectors/selector.js";

// A component's `<style>` reaches only the elements of that component: the build adds one class to every
// component instance the file writes (`scope-markup.ts`), and every compound of the file's selectors asks for it,
// except what `:global` escapes. The class is Svelte's own naming (`svelte-<hash>`), so the editor and the build
// agree on what a scoped file is.

const HASH_RADIX = 36;
const HASH_SEED = 5381;
const HASH_MULTIPLIER = 33;
const HASH_MODULUS = 2 ** 32;
const GLOBAL_CALL = /:global\(/u;
const GLOBAL_WORD = ":global";
const ROOT = ":root";

/**
 * The scope class of a file: `svelte-` and a hash of its path.
 *
 * @param file - The component's path, as the build and the editor both name it.
 * @returns The class every instance of the file's markup carries.
 */
export function scopeClassOf(file: string) {
  let hash = HASH_SEED;
  for (const character of file.replaceAll("\\", "/")) {
    hash = (hash * HASH_MULTIPLIER + (character.codePointAt(0) ?? 0)) % HASH_MODULUS;
  }

  return `svelte-${hash.toString(HASH_RADIX)}`;
}

// The index after the `)` that closes the `(` at `open`.
function closeOf({ text, open }: { text: string; open: number }) {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    depth += text[index] === "(" ? 1 : 0;
    depth -= text[index] === ")" ? 1 : 0;

    if (depth === 0) {
      return index + 1;
    }
  }

  return text.length;
}

// The parts of a complex selector: compounds and the combinators between them, kept as written.
function partsOf(selector: string) {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const character of selector.trim()) {
    depth += character === "(" ? 1 : 0;
    depth -= character === ")" ? 1 : 0;
    const isBreak = depth === 0 && (character === " " || character === ">");
    if (!isBreak) {
      current += character;
      continue;
    }

    if (current) {
      parts.push(current);
    }

    parts.push(character);
    current = "";
  }

  if (current) {
    parts.push(current);
  }

  return parts.filter((part, index) => part !== " " || parts[index - 1] !== " ");
}

// `:global(.a)` inside a compound keeps the `.a` and no scope; the rest of the compound is scoped.
function unwrapGlobal(compound: string) {
  let text = compound;
  for (let index = GLOBAL_CALL.exec(text)?.index; index !== undefined; index = GLOBAL_CALL.exec(text)?.index) {
    const open = index + GLOBAL_WORD.length;
    const end = closeOf({
      text,
      open
    });
    text = text.slice(0, index) + text.slice(open + 1, end - 1) + text.slice(end);
  }

  return text;
}

function scopeSelector({ selector, scope }: { selector: string; scope: string }) {
  let isGlobal = false;
  return partsOf(selector)
    .map(part => {
      const isCombinator = part === " " || part === ">";
      if (isCombinator || isGlobal) {
        return part;
      }

      if (part === GLOBAL_WORD) {
        isGlobal = true;
        return "";
      }

      const isWholeGlobal =
        part.startsWith(":global(") &&
        closeOf({
          text: part,
          open: GLOBAL_WORD.length
        }) === part.length;
      const isUnscoped = isWholeGlobal || part.startsWith(ROOT);
      if (isUnscoped) {
        return unwrapGlobal(part);
      }

      return `${unwrapGlobal(part)}.${scope}`;
    })
    .join("")
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/ ?> ?/gu, ">")
    .trim();
}

function unwrapAll(selector: string) {
  return unwrapGlobal(selector).replaceAll(/:global(?![\w-])\s*/gu, "");
}

/**
 * Adds the scope class to every compound of a selector list that `:global` does not escape, as Svelte does:
 * `.a > button` becomes `.a.svelte-x>button.svelte-x`, `.a :global(.b)` becomes `.a.svelte-x .b`, and
 * `:global .b` leaves everything after it as written.
 *
 * @param options - The selector list and the scope class; with no scope the list is only unwrapped.
 * @returns The selector list the matcher reads.
 */
export function scopeSelectorList({ text, scope }: { text: string; scope: string | undefined }) {
  return splitList(text)
    .map(selector =>
      scope
        ? scopeSelector({
            selector,
            scope
          })
        : unwrapAll(selector)
    )
    .join(", ");
}
