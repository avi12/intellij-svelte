import { defineCompletion } from "intellij-svelte/entrypoints";
import { ICON_NAMES, readIcon } from "intellij-svelte/ide";

import { suggestIconNames } from "./shared/icons/icon-names.ts";

const MAX_ITEMS = 60;
const SIZE = 16;
const TIMEOUT_MS = 1500;
const kept = new Map<string, Promise<Awaited<ReturnType<typeof readIcon>>>>();

function imageOf(name: (typeof ICON_NAMES)[number]) {
  const known = kept.get(name);
  if (known) {
    return known;
  }

  const loading = readIcon({
    name,
    size: SIZE
  });
  kept.set(name, loading);
  return loading;
}

export const completion = defineCompletion({
  filePatterns: ["*"],
  timeoutMs: TIMEOUT_MS,
  triggerCharacters: ["."],
  async run({ text, offset }) {
    const suggestion = suggestIconNames({
      text,
      offset,
      names: ICON_NAMES,
      limit: MAX_ITEMS
    });
    if (!suggestion) {
      return [];
    }

    const images: Record<string, NonNullable<Awaited<ReturnType<typeof readIcon>>>> = {};
    const items = await Promise.all(
      suggestion.names.map(async name => {
        const image = await imageOf(name);
        if (image) {
          images[name] = image;
        }

        return {
          label: name,
          detail: name.split(".").slice(0, -1).join("."),
          replaceStart: suggestion.start,
          replaceEnd: offset,
          insertText: name,
          ...(image && {
            imageId: name
          })
        };
      })
    );
    return {
      items,
      images
    };
  }
});
