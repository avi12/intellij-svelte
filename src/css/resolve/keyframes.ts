import type { ParsedStylesheet } from "#src/css/stylesheet/parse.js";
import { ANIMATABLE_KEYS } from "#src/css/values/motion.js";
import { propertyOf } from "#src/css/values/properties.js";
import type { WireStyle } from "#src/css/values/properties.js";

/**
 * The steps of the `@keyframes` rule an element's `animation` names, written as the style keys the host reads; the
 * last sheet to define the name wins, as in CSS. The host moves between the steps, so only what can move is kept.
 *
 * @param options - The name, the sheets, how a value is resolved (`var()` and the theme), and where problems go.
 * @returns The steps by offset (`"0"` to `"100"`), or `null` when no rule has the name or it moves nothing.
 */
export function resolveKeyframes({
  name,
  sheets,
  resolveValue,
  onProblem
}: {
  name: string;
  sheets: readonly ParsedStylesheet[];
  resolveValue: (value: string) => string | null;
  onProblem: (message: string) => void;
}) {
  const frames = sheets
    .map(sheet => sheet.keyframes.get(name))
    .filter(found => found !== undefined)
    .at(-1);
  if (frames === undefined) {
    onProblem(`animation: ${name} names no @keyframes rule`);
    return null;
  }

  const steps: Record<string, WireStyle> = {};
  for (const { offset, declarations } of frames) {
    const step: WireStyle = steps[String(offset)] ?? {};
    for (const { property, value } of declarations) {
      const resolved = resolveValue(value);
      const translation = resolved === null ? undefined : propertyOf(property)?.translate(resolved);
      // A size in px also takes its share-of-the-width key back out (null), which is nothing to move
      const entries = Object.entries(translation?.value ?? {}).filter(([, written]) => written !== null);
      const isMovable =
        translation?.error === undefined && entries.length > 0 && entries.every(([key]) => ANIMATABLE_KEYS.has(key));
      if (isMovable) {
        Object.assign(step, Object.fromEntries(entries));
      } else {
        onProblem(`@keyframes ${name} { ${property}: ${value} } cannot move, or is not a value in px or a color`);
      }
    }

    steps[String(offset)] = step;
  }

  return Object.keys(steps).length > 0 ? steps : null;
}
