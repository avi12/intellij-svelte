import { OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";

// The host reads an image file when an attribute naming it arrives, and keeps what it found: a file written, replaced
// or removed later shows only when the attribute is sent again.

/** An image's file name anywhere in a value: a path, a `file:` URL, or a list of items that name some. */
const IMAGE_NAME = /\.(?:svg|png|gif)\b/iu;

type SetOperation = Extract<Operation, { op: typeof OpKind.SET }>;

const open = new Set<(fileName: string) => void>();

/**
 * Sends again every attribute on screen that names a file called `fileName`, so the host reads that file anew.
 *
 * @param fileName - The file's own name, without its folders.
 * @example
 *   redrawImages("model-1.svg");
 */
export function redrawImages(fileName: string) {
  for (const redraw of open) {
    redraw(fileName);
  }
}

/**
 * The attributes of one ops host that name image files, which `redrawImages` sends again.
 *
 * @param push - Queues an operation for the host.
 * @returns `note` and `drop`, which take each attribute as it is set and removed, and `forget`, for a disposed element.
 * @example
 *   const images = createImageAttributes(push);
 */
export function createImageAttributes(push: (operation: Operation) => void) {
  const elements = new Map<number, Map<string, SetOperation>>();
  open.add(fileName => {
    for (const attributes of elements.values()) {
      for (const operation of attributes.values()) {
        if (!JSON.stringify(operation.value).includes(fileName)) {
          continue;
        }

        // Unset first: a host that compares values would take the same one for nothing new
        push({
          op: OpKind.UNSET,
          id: operation.id,
          name: operation.name
        });
        push(operation);
      }
    }
  });

  function drop({ id, name }: { id: number; name: string }) {
    elements.get(id)?.delete(name);
  }

  return {
    drop,
    note(operation: SetOperation) {
      if (!IMAGE_NAME.test(JSON.stringify(operation.value))) {
        drop(operation);
        return;
      }

      const attributes = elements.get(operation.id) ?? new Map<string, SetOperation>();
      attributes.set(operation.name, operation);
      elements.set(operation.id, attributes);
    },
    forget(id: number) {
      elements.delete(id);
    }
  };
}
