// Bare text beside or instead of elements, as in HTML: each run of it in a container is shown by a label of its own,
// which the tree does not hold. The engine knows it as `#text`, so it inherits its parent's style and matches no rule.

import { OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import type { EngineOperation } from "#src/renderer/engine-styler.js";
import { NodeType } from "#src/renderer/tree.js";
import type { ElementNode } from "#src/renderer/tree.js";

/** The tag the style engine knows a run of bare text by; no selector matches it. */
const TEXT_TAG = "#text";

/** The elements whose widget lays children out, so bare text in them is a child too. */
const CONTAINERS: ReadonlySet<string> = new Set([
  Tag.PANEL,
  Tag.CELL,
  Tag.TAB,
  Tag.SCROLL_PANE,
  Tag.SPLITTER,
  Tag.REVEAL,
  Tag.BUTTON
]);

// HTML's `white-space: normal`; a non-breaking space is not part of it
const whitespaceRun = /[ \t\n\r\f]+/g;
const leadingSpace = /^ /;
const trailingSpace = / $/;

interface TextBox {
  readonly id: number;
  text: string;
}

type Part = number | string;

// The element ids and the collapsed text runs between them, in order. Comments do not break a run.
function partsOf(element: ElementNode<number>) {
  const parts: Part[] = [];
  let run = "";
  function endRun() {
    const text = run.replace(whitespaceRun, " ");
    run = "";
    const isBlank = text === "" || text === " ";
    if (!isBlank) {
      parts.push(text);
    }
  }

  for (const child of element.children) {
    if (child.type === NodeType.TEXT) {
      run += child.value;
    } else if (child.type === NodeType.ELEMENT) {
      endRun();
      parts.push(child.native);
    }
  }

  endRun();
  // As at the ends of a line: nothing before the first part or after the last one
  const [first] = parts;
  if (typeof first === "string") {
    parts[0] = first.replace(leadingSpace, "");
  }

  const last = parts.at(-1);
  if (typeof last === "string") {
    parts[parts.length - 1] = last.replace(trailingSpace, "");
  }

  return parts;
}

/**
 * Whether an element shows its bare text in boxes of its own, not as its `text`. A button with text alone keeps it as
 * its own label.
 *
 * @example
 *   const isBoxed = isTextBoxed(element);
 */
export function isTextBoxed(element: ElementNode<number>) {
  const isContainer = CONTAINERS.has(element.name);
  const isPlainButton = element.name === Tag.BUTTON && !element.children.some(child => child.type === NodeType.ELEMENT);
  return isContainer && !isPlainButton;
}

/**
 * Keeps the boxes of every container's bare text in step with its text nodes.
 *
 * @param options - Where the boxes' operations go for the host and for the engine, and where their ids come from.
 * @returns `sync` after a container's children changed, `childIdsOf` to read them, `forget` when it is disposed.
 * @example
 *   const textBoxes = createTextBoxes({ newId, send: push, style: styler.push });
 */
export function createTextBoxes({
  newId,
  send,
  style
}: {
  newId: () => number;
  send: (operation: Operation) => void;
  style: (operation: EngineOperation) => void;
}) {
  const byParent = new Map<number, TextBox[]>();
  const childIds = new Map<number, number[]>();

  function create(text: string) {
    const id = newId();
    send({
      op: OpKind.CREATE,
      id,
      tag: Tag.LABEL
    });
    style({
      op: OpKind.CREATE,
      id,
      tag: TEXT_TAG
    });
    setText({
      id,
      text
    });
    return {
      id,
      text
    };
  }

  function setText({ id, text }: TextBox) {
    send({
      op: OpKind.SET,
      id,
      name: "text",
      value: text
    });
  }

  function dispose({ id }: TextBox) {
    style({
      op: OpKind.DISPOSE,
      id
    });
    send({
      op: OpKind.DISPOSE,
      id
    });
  }

  return {
    /** The ids of the element's children as the host shows them, boxes made, updated and dropped to match. */
    sync(element: ElementNode<number>) {
      const isBoxed = isTextBoxed(element);
      const boxes = byParent.get(element.native) ?? [];
      const used: TextBox[] = [];
      const ids: number[] = [];
      for (const part of partsOf(element)) {
        if (typeof part === "number") {
          ids.push(part);
          continue;
        }

        if (!isBoxed) {
          continue;
        }

        let box = boxes[used.length];
        if (!box) {
          box = create(part);
        } else if (box.text !== part) {
          box.text = part;
          setText(box);
        }

        used.push(box);
        ids.push(box.id);
      }

      for (const box of boxes.slice(used.length)) {
        dispose(box);
      }

      byParent.set(element.native, used);
      childIds.set(element.native, ids);
      return ids;
    },
    /** What `sync` last answered; empty for an element that never had children. */
    childIdsOf: (id: number) => childIds.get(id) ?? [],
    /** The operations that make an element's boxes in a new engine. */
    snapshotOf: (id: number) =>
      (byParent.get(id) ?? []).map(box => ({
        op: OpKind.CREATE,
        id: box.id,
        tag: TEXT_TAG
      })),
    forget(id: number) {
      for (const box of byParent.get(id) ?? []) {
        dispose(box);
      }

      byParent.delete(id);
      childIds.delete(id);
    }
  };
}

/** What `createTextBoxes` returns. */
export type TextBoxes = ReturnType<typeof createTextBoxes>;
