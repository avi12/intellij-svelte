import type { readImage } from "intellij-svelte/ide";

import { decodeImage } from "./decode.ts";
import { LocationKind } from "./locations.ts";
import type { Location } from "./locations.ts";
import { findFile, readLocal, readRemote } from "./read-bytes.ts";
import type { Bytes } from "./read-bytes.ts";
import { createValidatedCache } from "./validated-cache.ts";

// Turns a place an image is at into a picture the host can draw, once: bytes are kept until their file or their
// ETag changes, and the picture made from them is kept with them, so asking again costs nothing.

const FILE_FRESH_MS = 2000;
const REMOTE_FRESH_MS = 300_000;
const FAILED_MS = 60_000;

/** A picture ready to put in an inlay or a hover, and the place it was read from. */
export type Picture = NonNullable<Awaited<ReturnType<typeof readImage>>> & { origin: string };

/** What a load needs besides the place: the box to fit, what the user allows, and the means to read and draw. */
export interface PictureRequest {
  location: Location;
  box: {
    width: number;
    height: number;
  };
  isLoadingRemote: boolean;
  /** The project's root, when files must stay inside it; `null` when the user allowed any file. */
  confineTo: string | null;
}

export interface PictureLoaderOptions {
  readImage: (
    options: Pick<Parameters<typeof readImage>[0], "width" | "height"> & { source: { svg: string } | { data: string } }
  ) => ReturnType<typeof readImage>;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

/**
 * A loader of pictures with its own caches.
 *
 * @param options - How the host draws an image, and optionally the `fetch` and the clock (a test passes its own).
 * @returns `load(request)`, which answers `null` for anything it may not or cannot show.
 */
export function createPictureLoader({ readImage: draw, fetchImpl = fetch, now = Date.now }: PictureLoaderOptions) {
  const files = createValidatedCache<Bytes>({
    freshMs: FILE_FRESH_MS,
    failedMs: FAILED_MS,
    now
  });
  const remotes = createValidatedCache<Bytes>({
    freshMs: REMOTE_FRESH_MS,
    failedMs: FAILED_MS,
    now
  });
  const drawn = new Map<
    string,
    {
      bytes: Bytes;
      picture: Promise<Picture | null>;
    }
  >();

  function pictureOf({
    key,
    bytes,
    origin,
    box
  }: {
    key: string;
    bytes: Bytes;
    origin: string;
    box: PictureRequest["box"];
  }) {
    const id = `${key}|${box.width}x${box.height}`;
    const kept = drawn.get(id);
    if (kept?.bytes === bytes) {
      return kept.picture;
    }

    const decoded = decodeImage(bytes);
    const picture = decoded
      ? draw({
          source: decoded,
          ...box
        }).then(drawing =>
          drawing
            ? {
                ...drawing,
                origin
              }
            : null
        )
      : Promise.resolve(null);
    drawn.set(id, {
      bytes,
      picture
    });
    return picture;
  }

  return {
    async load({ location, box, isLoadingRemote, confineTo }: PictureRequest) {
      if (location.kind === LocationKind.DENIED) {
        return null;
      }

      if (location.kind === LocationKind.REMOTE) {
        if (!isLoadingRemote) {
          return null;
        }

        const bytes = await remotes.get(location.url, previous =>
          readRemote({
            url: location.url,
            previous,
            fetchImpl
          })
        );
        return (
          bytes &&
          pictureOf({
            key: location.url,
            bytes,
            origin: location.url,
            box
          })
        );
      }

      const file = await findFile({
        candidates: location.candidates,
        folder: confineTo
      });
      if (file === null) {
        return null;
      }

      const bytes = await files.get(file, previous =>
        readLocal({
          file,
          previous
        })
      );
      return (
        bytes &&
        pictureOf({
          key: file,
          bytes,
          origin: file,
          box
        })
      );
    },
    /** How many places are kept; for a test. */
    get kept() {
      return files.size + remotes.size;
    }
  };
}
