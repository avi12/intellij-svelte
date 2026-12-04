// What a resolved theme is, and where its files go.

import type { ThemeResource } from "#src/theme/resolution/assets.js";

/** The side of a `light-dark(...)` pair a theme takes. */
export const Side = {
  LIGHT: "light",
  DARK: "dark"
} as const;

/** The two looks a theme can have. */
export type Side = (typeof Side)[keyof typeof Side];

export const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/iu;

const LIGHT_DARK = /^light-dark\(\s*(#[0-9a-f]+)\s*,\s*(#[0-9a-f]+)\s*\)$/iu;

export const LIGHT_DARK_PREFIX = "light-dark(";

export const SHORT_HEX_LENGTH = 3;

export const PLAIN_HEX_LENGTH = 6;

export const NONE = "none";

/** A text attribute with every colour a plain hex colour: what the colour scheme file is written from. */
export interface ResolvedAttribute {
  readonly name: string;
  readonly inheritsFrom?: string | undefined;
  readonly foreground?: string | undefined;
  readonly background?: string | undefined;
  readonly fontType?: number | undefined;
  readonly effectColor?: string | undefined;
  readonly effectType?: number | undefined;
  readonly errorStripe?: string | undefined;
}

/** An editor colour scheme with every colour resolved. */
export interface ResolvedScheme {
  readonly name: string;
  readonly isDark: boolean;
  readonly colors: Readonly<Record<string, string>>;
  readonly attributes: readonly ResolvedAttribute[];
}

/** One theme of the IDE, ready to be written: its ids, its JSON, and its colour scheme. */
export interface ResolvedTheme {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly isDark: boolean;

  /** What `.theme.json` holds, in the order it is written. */
  readonly json: Readonly<Record<string, unknown>>;
  readonly scheme: ResolvedScheme | undefined;

  /** The editor colour scheme file of the project, when the theme names one instead of writing it. */
  readonly schemeFile: string | undefined;

  /** The pictures, icons and scheme to copy into the plugin. */
  readonly files: readonly ThemeResource[];
}

/**
 * Where the colour scheme of a theme is, as the theme JSON and `plugin.xml` name it (the file adds `.xml`).
 *
 * @param slug - The theme's file name without extension.
 * @returns The path inside the plugin's resources.
 */
export function schemePath(slug: string) {
  return `/colorSchemes/${slug}`;
}

/**
 * Where the JSON of a theme is, as `plugin.xml` names it.
 *
 * @param slug - The theme's file name without extension.
 * @returns The path inside the plugin's resources.
 */
export function themePath(slug: string) {
  return `/themes/${slug}.theme.json`;
}

/** What a colour is resolved against: the file for errors, the side of `light-dark` pairs, and the palette by name. */
export interface Context {
  readonly file: string;
  readonly side: Side;
  readonly palette: Readonly<Record<string, string>>;
}

/** Whether a value is a plain object. */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

/** The side's half of a `light-dark(light, dark)` value. */
export function pickSide({ value, side }: { value: string; side: Side }) {
  const pair = LIGHT_DARK.exec(value);
  if (pair === null) {
    return value;
  }

  return (side === Side.LIGHT ? pair[1] : pair[2]) ?? value;
}

/** The message for a value that is not a color. */
export function colorError({ file, where, value }: { file: string; where: string; value: unknown }) {
  return new Error(
    `${file}: ${where} is ${JSON.stringify(value)}, which is not a colour: write #rrggbb, #rrggbbaa or ` +
      "light-dark(#light, #dark), or the name of an entry of colors"
  );
}

/** A name as a file name: lower case, words joined by dashes. */
export function slugOf(text: string) {
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
}
