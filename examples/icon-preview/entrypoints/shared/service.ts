import { ICON_NAMES, readIcon, readImage, readProjectInfo } from "intellij-svelte/ide";
import type { IconName } from "intellij-svelte/ide";
import type { LanguageDocument } from "intellij-svelte/language";

import { findReferences, ReferenceKind } from "./icons/references.ts";
import type { Reference } from "./icons/references.ts";
import { locate } from "./pictures/locations.ts";
import { createPictureLoader } from "./pictures/pictures.ts";
import type { Picture } from "./pictures/pictures.ts";
import { settings } from "./settings.ts";

// What the inlay and the hover share: the references of a document kept per version, and the picture of one,
// whatever it names. The caches live as long as the plugin does.

const pictureLoader = createPictureLoader({ readImage });
const references = new Map<
  string,
  {
    version: number;
    found: readonly Reference[];
  }
>();
const icons = new Map<string, Promise<Picture | null>>();

/** The references of a document, found once for each version of its text. */
export function referencesOf({ path, version, text }: Pick<LanguageDocument, "path" | "version" | "text">) {
  const kept = references.get(path);
  if (kept?.version === version) {
    return kept.found;
  }

  const found = findReferences(text);
  references.set(path, {
    version,
    found
  });
  return found;
}

function iconPicture({ name, size }: { name: IconName; size: number }) {
  const key = `${name}|${size}`;
  const kept = icons.get(key);
  if (kept) {
    return kept;
  }

  const picture = readIcon({
    name,
    size
  }).then(image =>
    image
      ? {
          image,
          width: size,
          height: size,
          origin: name
        }
      : null
  );
  icons.set(key, picture);
  return picture;
}

/**
 * The picture a reference names, fitted into a box, or `null` when there is none to show: an unknown icon, a file
 * that is missing, too large or outside the project, a link the settings turn off or that does not answer.
 *
 * @param options - The file the reference is in, the reference, and the box in logical pixels.
 * @returns The picture, or `null`; never throws.
 */
export async function pictureOf({
  document,
  reference,
  box
}: {
  document: Pick<LanguageDocument, "path">;
  reference: Reference;
  box: {
    width: number;
    height: number;
  };
}) {
  try {
    if (reference.kind === ReferenceKind.ICON) {
      const name = ICON_NAMES.find(known => known === reference.value);
      return name === undefined
        ? null
        : await iconPicture({
            name,
            size: box.height
          });
    }

    const { isLoadingRemote, isReadingOutsideProject } = settings.get();
    const { basePath } = await readProjectInfo();
    return await pictureLoader.load({
      location: locate({
        value: reference.value,
        documentPath: document.path,
        projectRoot: basePath,
        isOutsideAllowed: isReadingOutsideProject
      }),
      box,
      isLoadingRemote,
      confineTo: isReadingOutsideProject ? null : basePath
    });
  } catch {
    return null;
  }
}
