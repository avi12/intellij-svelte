import { type Operation, OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";

/** The tags a user operates, which therefore need a name a screen reader can say. */
export const NAMED_TAGS: ReadonlySet<Tag> = new Set([
  Tag.BUTTON,
  Tag.LINK,
  Tag.TEXT_FIELD,
  Tag.PASSWORD_FIELD,
  Tag.NUMBER_FIELD,
  Tag.SLIDER,
  Tag.TEXT_AREA,
  Tag.CHECK_BOX,
  Tag.SWITCH,
  Tag.RADIO,
  Tag.COMBO_BOX,
  Tag.LIST,
  Tag.TREE,
  Tag.TABLE,
  Tag.SEARCH_FIELD,
  Tag.WEB_VIEW,
  Tag.SVG_IMAGE,
  Tag.CANVAS
]);

/** The attributes a name is read from, in the order the host reads them: see "Accessibility" in `API.md`. */
const NAME_ATTRIBUTES = ["label", "text", "tooltip", "placeholder", "icon"] as const;

/** An element the user operates that a screen reader would find without a name. */
export interface UnnamedWidget {
  /** The element's id in the host's tree. */
  id: number;
  /** What it is. */
  tag: Tag;
}

/**
 * Replays what a plugin drew and returns every button, field, list or other element the user operates that has
 * no `label`, text, `tooltip`, `placeholder` or icon: the ones a screen reader says nothing about.
 *
 * ```ts
 * const ide = await createFakeIde({ toolWindows: { Todo } });
 * await ide.openSurface("Todo");
 * assert.deepEqual(findUnnamedWidgets(ide.ops), []);
 * ```
 *
 * @example
 *   assert.deepEqual(findUnnamedWidgets(ide.ops), []);
 */
export function findUnnamedWidgets(operations: readonly Operation[]) {
  const nodes = new Map<
    number,
    {
      tag: Tag;
      words: Set<string>;
    }
  >();
  for (const operation of operations) {
    if (operation.op === OpKind.CREATE) {
      // The wire carries any string; the host ignores a tag it does not know, and so does this
      const tag = Object.values(Tag).find(known => known === operation.tag);
      if (tag) {
        nodes.set(operation.id, {
          tag,
          words: new Set()
        });
      }
    } else if (operation.op === OpKind.DISPOSE) {
      nodes.delete(operation.id);
    } else if (operation.op === OpKind.SET || operation.op === OpKind.UNSET) {
      const node = nodes.get(operation.id);
      const isNameSource = NAME_ATTRIBUTES.some(attribute => attribute === operation.name);
      if (!node || !isNameSource) {
        continue;
      }

      const isSaid =
        operation.op === OpKind.SET && typeof operation.value === "string" && operation.value.trim() !== "";
      if (isSaid) {
        node.words.add(operation.name);
      } else {
        node.words.delete(operation.name);
      }
    }
  }
  return [...nodes]
    .filter(([, { tag, words }]) => NAMED_TAGS.has(tag) && words.size === 0)
    .map(([id, { tag }]) => ({
      id,
      tag
    }));
}
