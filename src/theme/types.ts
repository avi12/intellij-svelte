import type { EditorColorKey, TextAttributesKeyName, ThemeUi, ThemeWildcardKey } from "./generated/theme-keys.ts";

/** A colour as the IDE reads it: `#rrggbb`, or `#rrggbbaa` where the IDE allows transparency. */
export type HexColor = `#${string}`;

/** Two colours for one value, CSS-shaped: `light-dark(#ffffff, #1e1f22)` is the first in the light theme, the second in the dark one. */
export type LightDark = `light-dark(${string}, ${string})`;

/** What a colour is written as: a hex colour or a `light-dark` pair. */
export type ThemeColorValue = HexColor | LightDark;

/** The named colours of a theme (`colors`), which `ui` and `editorScheme` refer to by name. */
export type ThemePalette = Readonly<Record<string, ThemeColorValue | Partial<PerSideColors>>>;

/** A colour, or the name of an entry of the theme's `colors`. */
export type ThemeColorRef<Palette extends ThemePalette> = ThemeColorValue | (keyof Palette & string);

/**
 * One of the themes of the IDE a theme can build on, by its id: what the theme does not say, the parent says.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/themes-getting-started.html
 */
export const ThemeParent = {
  /** The classic dark theme. */
  DARCULA: "Darcula",
  /** The classic light theme. */
  INTELLIJ: "IntelliJ",
  /** The Dark theme of the new UI. */
  EXPERIMENTAL_DARK: "ExperimentalDark",
  /** The Light theme of the new UI. */
  EXPERIMENTAL_LIGHT: "ExperimentalLight",
  /** The Light theme with light headers of the classic UI. */
  JETBRAINS_LIGHT: "JetBrainsLightTheme",
  /** The High Contrast theme. */
  JETBRAINS_HIGH_CONTRAST: "JetBrainsHighContrastTheme",
  /** The Islands Dark theme. */
  ISLANDS_DARK: "Islands Dark",
  /** The Islands Light theme. */
  ISLANDS_LIGHT: "Islands Light",
  /** The Islands theme in Darcula's colours. */
  ISLANDS_DARCULA: "Islands Darcula"
} as const;

/** One of `ThemeParent`'s values. */
export type ThemeParent = (typeof ThemeParent)[keyof typeof ThemeParent];

/**
 * The font style of text, as the `fontType` of `TextAttributes` (`Font.PLAIN`, `BOLD`, `ITALIC` and both) in the CSS words.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/color-scheme-management.html
 */
export const FontStyle = {
  /** `Font.PLAIN`. */
  PLAIN: "normal",
  /** `Font.BOLD`. */
  BOLD: "bold",
  /** `Font.ITALIC`. */
  ITALIC: "italic",
  /** `Font.BOLD | Font.ITALIC`. */
  BOLD_ITALIC: "bold italic"
} as const;

/** One of `FontStyle`'s values: each colour of a text attribute is a hex colour or a name of `colors`. */
export type FontStyle = (typeof FontStyle)[keyof typeof FontStyle];

/**
 * The effect drawn with the text; give one: `{ underline: "#ff0000" }`, `{ wave: "#ff0000" }`, `{ boxed }`, `{ strikeout }`,
 * `{ boldUnderline }` or `{ dotted }`, each with its colour.
 */
export type ThemeEffect<Color extends string> =
  | { readonly underline: Color }
  | { readonly wave: Color }
  | { readonly boxed: Color }
  | { readonly strikeout: Color }
  | { readonly boldUnderline: Color }
  | { readonly dotted: Color };

/** What one text attribute of the editor looks like. */
export interface ThemeTextAttributes<Color extends string> {
  readonly foreground?: Color;
  readonly background?: Color;
  readonly fontStyle?: FontStyle;
  readonly effects?: ThemeEffect<Color>;

  /** The colour of the mark in the scroll bar's error stripe. */
  readonly errorStripe?: Color;

  /** The attribute this one takes what it does not say from. */
  readonly inheritsFrom?: TextAttributesKeyName;
}

/**
 * The editor colour scheme of a theme.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/color-scheme-management.html
 */
export interface ThemeEditorScheme<Color extends string> {
  /** The named colours of the editor: `{ SELECTION_BACKGROUND: "#3d4b6b" }`. */
  readonly colors?: Partial<Record<EditorColorKey, Color | "none">>;

  /** The text attributes: `{ DEFAULT_KEYWORD: { foreground: "#cf8e6d", fontStyle: "bold" } }`. */
  readonly attributes?: Partial<Record<TextAttributesKeyName, ThemeTextAttributes<Color>>>;
}

/** The `ui` of a theme: every key the IDE documents, with its description as the hint, and `"*"` for all components. */
export type ThemeUiOptions<Color extends string> = ThemeUi<
  Color | PerSide<Color>,
  PerSide<Color | boolean | number | string>
> & {
  readonly "*"?: Partial<Record<ThemeWildcardKey, Color>>;
};

/**
 * A picture behind the IDE's windows.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/themes-extras.html
 */
export interface ThemeBackground {
  /** A `.png`, `.jpg` or `.svg` file of the project, copied into the plugin: `"images/hills.png"`. */
  readonly image: string;

  /** How strongly the picture shows, from 1 to 100 (opaque); 15 when left out. */
  readonly opacity?: number;
}

/**
 * The bevelled outline of buttons and inputs.
 *
 * @see https://developer.mozilla.org/docs/Web/CSS/corner-shape
 */
export interface ThemeBevel {
  /** How far the cut reaches along each edge, in pixels. */
  readonly size: number;

  /** The width of the outline, in pixels; 2 when left out. */
  readonly width?: number;

  /** The padding inside a button, `top,left,bottom,right`; `3,14,3,14` when left out. */
  readonly buttonPadding?: string;

  /** The padding inside an input, `top,left,bottom,right`; `4,8,4,8` when left out. */
  readonly inputPadding?: string;
}

/**
 * Keys the IDE reads but none of its files lists, so neither autocomplete nor the build can check them: Swing's own
 * (`Button.foreground`) and those the IDE builds at run time (`Popup.Border.color`). Prefer `ui` and `editorScheme`,
 * where a typo fails the build.
 */
export interface ThemeUndocumented<Color extends string> {
  readonly ui?: Readonly<Record<string, PerSide<Color | boolean | number | string>>>;
  readonly editorColors?: Readonly<Record<string, Color | "none">>;
  readonly editorAttributes?: Readonly<Record<string, ThemeTextAttributes<Color>>>;
}

/** A palette colour for one side only, left out on the other: `{ dark: "#00e5ff" }`. */
export interface PerSideColors {
  readonly light: ThemeColorValue;
  readonly dark: ThemeColorValue;
}

/** One value for both themes, or one for each of the light and the dark theme. */
export type PerSide<Value> =
  | Value
  | {
      readonly light: Value;
      readonly dark: Value;
    };

/** A key of the icon `ColorPalette`: an icon palette name, or the default colour to replace everywhere. */
export type IconColorKey = `${string}.${string}` | HexColor;

/** What `defineTheme` takes; only `name` is required. */
export interface ThemeOptions<Palette extends ThemePalette = ThemePalette> {
  /** The name the IDE shows; a theme that makes both variants gets " Light" and " Dark" after it. */
  readonly name: string;

  /**
   * Whether the theme is dark. Left out, the file makes both: a light and a dark theme, each picking its side of
   * every `light-dark(#light, #dark)` pair.
   */
  readonly isDark?: boolean;

  /**
   * The theme to build on; left out, the IDE's own default for the kind of theme. A file that makes both themes
   * can name one for each: `{ light: "Islands Light", dark: "Islands Dark" }`.
   */
  readonly parent?: PerSide<ThemeParent>;

  /**
   * The id the IDE remembers the user's choice by; `<plugin id>.<file name>` when left out. Set it before renaming
   * the file of a published theme. A file that makes both themes adds `-light` and `-dark` to a single id, or takes
   * one for each: `{ light: "CyberpunkLight", dark: "CyberpunkDark" }`.
   */
  readonly id?: PerSide<string>;

  /**
   * Buttons and inputs with two opposite corners cut on the diagonal, as CSS `corner-shape: bevel`: the top-left and
   * bottom-right corners, outlined in the theme's border colours.
   */
  readonly bevel?: ThemeBevel;

  /** The author the IDE shows; the plugin's vendor when left out. */
  readonly author?: string;

  /** Named colours, for `ui` and `editorScheme` to refer to by name. */
  readonly colors?: Palette;

  /** The look of the IDE's own components (buttons, progress bars, tool windows). */
  readonly ui?: ThemeUiOptions<ThemeColorRef<Palette>>;

  /**
   * The editor colour scheme: written here, or a scheme file of the project exported from the IDE
   * (`"schemes/Dusk.icls"`).
   */
  readonly editorScheme?: ThemeEditorScheme<ThemeColorRef<Palette>> | PerSide<`${string}.${"icls" | "xml"}`>;

  /** Keys the IDE reads but does not list (see `ThemeUndocumented`); unchecked, so kept apart from `ui`. */
  readonly undocumented?: ThemeUndocumented<ThemeColorRef<Palette>>;

  /** A picture behind the editor and the tool windows. */
  readonly background?: ThemeBackground;

  /** A picture on the empty frame, shown when no file is open. */
  readonly emptyFrameBackground?: ThemeBackground;

  /** The IDE's icons recoloured: `{ "Actions.Red": "accent", "#db5860": "#d61a26" }`. */
  readonly iconColors?: Readonly<Partial<Record<IconColorKey, ThemeColorRef<Palette>>>>;

  /**
   * The IDE's icons replaced, by their path: `{ "/actions/compile.svg": "icons/factory.svg" }`. The new icon is an
   * `.svg` file of the project, copied into the plugin; one that starts with `/` is already among its resources.
   */
  readonly icons?: Readonly<Record<string, string>>;
}
