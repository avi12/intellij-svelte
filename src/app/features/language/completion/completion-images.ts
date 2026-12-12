import type { WireImage } from "#src/protocol/areas/language/document/language-document.js";

/**
 * Sends every picture once: a suggestion with its own `image` gets an `imageId` instead, and suggestions with the
 * same picture share the id. A list of thousands of rows with a few dozen icons is then a few dozen icons on the
 * wire, not thousands. A suggestion that already names an `imageId` keeps it, and a glyph or text picture stays inline.
 *
 * @param options - The suggestions, and the pictures the provider already shares by id.
 * @returns The suggestions with no inline picture, and every picture by id.
 */
export function shareImages<
  Item extends {
    image?: WireImage | undefined;
    imageId?: string | undefined;
  }
>({ items, images }: { items: readonly Item[]; images: Readonly<Record<string, WireImage>> }) {
  const all: Record<string, WireImage> = { ...images };
  const idOf = new Map(Object.entries(images).map(([id, image]) => [JSON.stringify(image), id]));
  let counter = 0;

  function nextId() {
    let id = `image-${counter}`;
    while (id in all) {
      counter += 1;
      id = `image-${counter}`;
    }
    return id;
  }

  const shared = items.map(({ image, ...item }) => {
    if (image === undefined || item.imageId !== undefined) {
      return item;
    }

    // A glyph or a text is a few bytes of its own: an id would cost more than the picture, and each row has its own
    if ("glyph" in image || "text" in image) {
      return {
        ...item,
        image
      };
    }

    const key = JSON.stringify(image);
    const id = idOf.get(key) ?? nextId();
    idOf.set(key, id);
    all[id] = image;
    return {
      ...item,
      imageId: id
    };
  });
  return {
    items: shared,
    images: all
  };
}
