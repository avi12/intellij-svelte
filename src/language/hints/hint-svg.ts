import { PICTURE_FONT } from "#src/language/pictures/picture-font.js";
import { escapeMarkup } from "#src/lib/escape.js";

const NAMESPACE = "http://www.w3.org/2000/svg";
/** The side of a row icon, a gutter icon and a swatch, in pixels. */
const ICON_SIZE = 16;
const SWATCH_INSET = 2;
// Grey at half opacity reads on light and dark themes alike, so a white or a transparent color still shows its edge
const SWATCH_OUTLINE = "#88888888";
/** The height of a text hint, the line height of the editor's inlay hints. */
export const HINT_HEIGHT = 16;
const HINT_FONT_SIZE = 11;
// The average advance of the UI font at the hint's size: a label is measured without a font engine
const HINT_CHARACTER_WIDTH = 6.6;
const HINT_PADDING = 6;
// The text colour the IDE paints an SVG in, again when the theme changes
const TEXT_COLOR = "currentColor";

/**
 * A 16 by 16 square of a CSS color with a faint outline, so a white or a transparent color still shows: the icon of a
 * completion row, a gutter mark or an inlay of a color value.
 *
 * @example
 *   import { swatchSvg } from "intellij-svelte/language";
 *   const row = { label: "accent", image: { svg: swatchSvg("#0067c0") } };
 *   const marker = { offset, icon: { svg: swatchSvg("rgb(0 103 192 / 50%)") } };
 * @param color - Any CSS color: `#0067c0`, `rgb(…)`, `transparent`.
 * @returns The SVG source.
 */
export function swatchSvg(color: string) {
  const side = ICON_SIZE - 2 * SWATCH_INSET;
  return (
    `<svg xmlns="${NAMESPACE}" width="${ICON_SIZE}" height="${ICON_SIZE}"><rect x="${SWATCH_INSET}" ` +
    `y="${SWATCH_INSET}" width="${side}" height="${side}" fill="${escapeMarkup(color)}" stroke="${SWATCH_OUTLINE}"/></svg>`
  );
}

/**
 * The width {@link labelSvg} gives a label, to size an inlay or lay hints side by side.
 *
 * @example
 *   import { labelWidth } from "intellij-svelte/language";
 *   const inlay = { offset, image: { svg: labelSvg({ label: "16px" }) }, width: labelWidth("16px") };
 *   labelWidth(""); // 12: the padding alone
 * @param label - The text of the hint.
 * @returns The width in pixels.
 */
export function labelWidth(label: string) {
  return Math.ceil(label.length * HINT_CHARACTER_WIDTH + 2 * HINT_PADDING);
}

/**
 * A short text as a picture, the way the editor draws an inlay hint after a value (a resolved size, a unit, a key's
 * value), set in the framework's picture font so the IDE draws it in its UI font.
 *
 * @example
 *   import { labelSvg } from "intellij-svelte/language";
 *   const inlay = { offset, image: { svg: labelSvg({ label: "= 16px" }) }, tooltip: "Resolved size" };
 *   labelSvg({ label: "Accent", color: "#0067c0" }); // a coloured hint
 * @param options - The `label`, and its `color` (`currentColor`, the editor's text colour, when left out).
 * @returns The SVG source, {@link labelWidth} wide and {@link HINT_HEIGHT} high.
 */
export function labelSvg({ label, color = TEXT_COLOR }: { label: string; color?: string }) {
  return (
    `<svg xmlns="${NAMESPACE}" width="${labelWidth(label)}" height="${HINT_HEIGHT}"><text x="${HINT_PADDING}" ` +
    `y="${HINT_HEIGHT / 2}" ${PICTURE_FONT} font-size="${HINT_FONT_SIZE}" fill="${escapeMarkup(color)}" ` +
    `dominant-baseline="central">${escapeMarkup(label)}</text></svg>`
  );
}
