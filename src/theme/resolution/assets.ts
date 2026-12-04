// The files a theme brings: backgrounds, icon swaps and a scheme's own source.

import type { Side } from "#src/theme/resolution/model.js";
import { slugOf } from "#src/theme/resolution/model.js";
import { ofSide } from "#src/theme/resolution/ui.js";
import type { ThemeOptions } from "#src/theme/types.js";

const BACKGROUND_KEYS = ["background", "emptyFrameBackground"] as const;

const DEFAULT_OPACITY = 15;

const MAX_OPACITY = 100;

const IMAGE_FILE = /\.(?:png|jpe?g|svg)$/iu;

/** The editor and empty-frame background images of one side. */
export function resolveBackgrounds({ theme, slug, file }: { theme: ThemeOptions; slug: string; file: string }) {
  const images: ThemeResource[] = [];
  const json: Record<string, unknown> = {};
  for (const key of BACKGROUND_KEYS) {
    const background = theme[key];
    if (background === undefined) {
      continue;
    }

    const { image, opacity = DEFAULT_OPACITY } = background;
    const extension = typeof image === "string" ? IMAGE_FILE.exec(image)?.[0] : undefined;
    if (extension === undefined) {
      throw new Error(
        `${file}: ${key}.image is ${JSON.stringify(image)}: name a .png, .jpg or .svg file of the project`
      );
    }

    const isInRange = Number.isInteger(opacity) && opacity >= 1 && opacity <= MAX_OPACITY;
    if (!isInRange) {
      throw new Error(`${file}: ${key}.opacity is ${JSON.stringify(opacity)}: write a whole number from 1 to 100`);
    }

    const resource = `/themes/${slug}-${slugOf(key)}${extension.toLowerCase()}`;
    images.push({
      source: image,
      resource
    });
    json[key] = {
      // The IDE reads it with ClassLoader.getResourceAsStream, which finds no path that starts with a slash
      image: resource.slice(1),
      transparency: opacity,
      fill: "scale",
      anchor: "center"
    };
  }

  return {
    images,
    json
  };
}

const SCHEME_FILE = /\.(?:icls|xml)$/iu;

/** A file of the project the plugin carries: where the project keeps it, and where the plugin does. */
export interface ThemeResource {
  readonly source: string;
  readonly resource: string;
}

/** The scheme file a side names, or undefined for a scheme written in the theme itself. */
export function schemeSource({ theme, side, file }: { theme: ThemeOptions; side: Side; file: string }) {
  const chosen = ofSide({
    value: theme.editorScheme,
    side
  });
  if (typeof chosen !== "string") {
    return undefined;
  }

  if (!SCHEME_FILE.test(chosen)) {
    throw new Error(`${file}: editorScheme is "${chosen}": name an .icls or .xml file exported from the IDE`);
  }

  return chosen;
}

/** The icons a theme swaps for the project's own. */
export function resolveIconSwaps({
  icons = {},
  slug,
  file
}: {
  icons: ThemeOptions["icons"];
  slug: string;
  file: string;
}) {
  const files: ThemeResource[] = [];
  const swaps = Object.entries(icons).map(([path, icon], index) => {
    if (icon.startsWith("/")) {
      return [path, icon] as const;
    }

    if (!icon.toLowerCase().endsWith(".svg")) {
      throw new Error(`${file}: icons["${path}"] is "${icon}": name an .svg file of the project`);
    }

    const resource = `/themes/${slug}-icons/${index}.svg`;
    files.push({
      source: icon,
      resource
    });
    return [path, resource] as const;
  });
  return {
    files,
    swaps: Object.fromEntries(swaps)
  };
}
