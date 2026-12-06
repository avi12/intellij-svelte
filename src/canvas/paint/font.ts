const SHORTHAND =
  /^(?<modifiers>(?:(?:italic|oblique|normal|bold|bolder|lighter|small-caps|[1-9]00)\s+)*)(?<size>\d*\.?\d+)(?<unit>px|pt)(?:\/\S+)?\s+(?<family>.+)$/iu;
const BOLD = /\b(?:bold|bolder|[6-9]00)\b/iu;
const ITALIC = /\b(?:italic|oblique)\b/iu;
const QUOTES = /^["']|["']$/gu;
const PIXELS_PER_POINT = 4 / 3;

/**
 * The parts of a CSS `font` shorthand the host draws with.
 *
 * @param text - Like `"bold 14px JetBrains Mono, monospace"`.
 * @returns The parts, or `null` for text that is no font.
 * @example
 *   parseFont("italic 12px sans-serif");
 */
export function parseFont(text: string) {
  const { modifiers = "", size, unit, family } = SHORTHAND.exec(text.trim())?.groups ?? {};
  if (size === undefined || family === undefined) {
    return null;
  }

  const isPoints = unit?.toLowerCase() === "pt";
  return {
    isBold: BOLD.test(modifiers),
    isItalic: ITALIC.test(modifiers),
    size: Number(size) * (isPoints ? PIXELS_PER_POINT : 1),
    families: family
      .split(",")
      .map(name => name.trim().replaceAll(QUOTES, ""))
      .join(",")
  };
}
