import { SUBSTITUTION_LIMIT } from "./catalog.ts";
import type { CatalogEntry } from "./catalog.ts";

const TOKEN = /\$(?:\$|([1-9])|(\w+)\$)/gu;
const SLOT = /\$([1-9])/gu;

/** The substitutions of `getMessage`: one string fills `$1`, a list fills `$1`..`$9`. */
export type Substitutions = string | readonly string[];

function slotOf({ index, substitutions }: { index: number; substitutions: readonly string[] }) {
  const isInRange = index >= 1 && index <= SUBSTITUTION_LIMIT;
  return isInRange ? (substitutions[index - 1] ?? "") : "";
}

function fillSlots({ content, substitutions }: { content: string; substitutions: readonly string[] }) {
  return content.replaceAll(SLOT, (_token, digit: string) =>
    slotOf({
      index: Number(digit),
      substitutions
    })
  );
}

/**
 * Fills one message the way `chrome.i18n.getMessage` does: `$name$` is the placeholder of that name (matched without
 * regard to case) whose `content` may itself hold `$1`..`$9`, `$1`..`$9` is a substitution, `$$` is a dollar sign.
 *
 * @param options - The catalog entry and what fills its slots.
 * @returns The text; a slot with nothing to fill it, and a placeholder the entry does not declare, are empty, `$0` and
 * a `$name` with no closing `$` stay as written, and more than nine substitutions give an empty text.
 */
export function formatMessage({ entry, substitutions = [] }: { entry: CatalogEntry; substitutions?: Substitutions }) {
  const list = typeof substitutions === "string" ? [substitutions] : substitutions;
  if (list.length > SUBSTITUTION_LIMIT) {
    return "";
  }

  const placeholders = new Map(
    Object.entries(entry.placeholders ?? {}).map(([name, value]) => [name.toLowerCase(), value.content])
  );
  return entry.message.replaceAll(TOKEN, (token, digit: string | undefined, name: string | undefined) => {
    if (token === "$$") {
      return "$";
    }

    if (digit !== undefined) {
      return slotOf({
        index: Number(digit),
        substitutions: list
      });
    }

    return fillSlots({
      content: placeholders.get((name ?? "").toLowerCase()) ?? "",
      substitutions: list
    });
  });
}
