import { ideLink } from "#src/ide/connection.js";
import { forgetGutterClicks, trackGutterClicks } from "#src/ide/editor/gutter/gutter-clicks.js";
import { gutterIconSchema, toGutterMark } from "#src/ide/editor/gutter/gutter-icon.js";
import type { GutterClickFunction, GutterIcon } from "#src/ide/editor/gutter/gutter-icon.js";
import { holdUntilStop } from "#src/ide/session.js";
import { LINE_STATUS_COLORS } from "#src/protocol/areas/editor/markers/decorations.js";
import type {
  AddHighlighters,
  HighlighterStyle,
  LineStatus,
  WireHighlighterStyle
} from "#src/protocol/areas/editor/markers/decorations.js";
import { DecorationsMessageType } from "#src/protocol/areas/editor/markers/decorations.js";

/**
 * How highlighters look: `background`, a stripe in the gutter (`gutterColor`, or `lineStatus` for the colours of
 * the editor's own change markers), a `gutter` icon, and the `layer` they are painted on.
 */
export interface HighlightersStyle extends Omit<HighlighterStyle, "gutter" | "gutterIcon"> {
  /** The stripe of a kind of change, in the theme's colour for it; `gutterColor` wins when both are given. */
  readonly lineStatus?: LineStatus;

  /** An icon in the gutter beside each range, with its click, right-click menu, popup, alignment and label. */
  readonly gutter?: GutterIcon;

  /**
   * An icon in the gutter beside each range: a field of the IDE's icons or an `.svg` or `.png` file of `public/`.
   *
   * @deprecated Use `gutter: { icon }`.
   */
  readonly gutterIcon?: string;

  /**
   * Called when the gutter icon is pressed, which also makes the pointer a hand over it.
   *
   * @deprecated Use `gutter: { icon, onClick }`.
   */
  readonly onClick?: GutterClickFunction;
}

/** What `addHighlighters` takes: the file, the ranges, and optionally how they look. */
export interface HighlightersOptions extends Omit<AddHighlighters, "style"> {
  readonly style?: HighlightersStyle;
}

let lastClicksKey = 0;

function wireStyle({ style, clicksKey }: { style: HighlightersStyle | undefined; clicksKey: string }) {
  if (!style) {
    return undefined;
  }

  const { lineStatus, gutterIcon, onClick, gutter: written, gutterColor, ...rest } = style;
  const color = gutterColor ?? (lineStatus === undefined ? undefined : LINE_STATUS_COLORS[lineStatus]);
  const gutter: GutterIcon | undefined =
    written ??
    (gutterIcon === undefined
      ? undefined
      : {
          icon: gutterIcon,
          tooltip: rest.tooltip,
          onClick
        });
  const wired: WireHighlighterStyle = {
    ...rest,
    ...(color === undefined ? {} : { gutterColor: color }),
    ...(gutter === undefined
      ? {}
      : {
          gutter: toGutterMark({
            icon: gutterIconSchema.parse(gutter),
            keep: trackGutterClicks(clicksKey)
          })
        })
  };
  return wired;
}

/**
 * Marks ranges of a file's text: a background, a stripe in the gutter, an icon in the gutter, or all of them.
 * A range is whole lines (`startLine` to `endLine`, both included, from zero) or
 * offsets (`start` to `end`); a colour is `#rrggbb`, `#rrggbbaa` or the name of a
 * colour of the IDE's theme. The marks follow the text as it is edited, and go
 * when the plugin stops.
 *
 * @param highlighters - The file and its ranges; optionally their `style`, without which they look like search results.
 * @returns A handle whose `remove()` takes the marks away.
 * @example
 * const path = "C:/project/src/main.ts";
 * const marks = await addHighlighters({
 *   path,
 *   ranges: [{ startLine: 4, endLine: 6 }],
 *   style: { gutter: { icon: "AllIcons.General.Warning", tooltip: "Check this", onClick: ({ line }) => console.log(line) } }
 * });
 * await marks.remove();
 * @see https://plugins.jetbrains.com/docs/intellij/editor-components.html
 */
export async function addHighlighters(highlighters: HighlightersOptions) {
  const link = ideLink();
  lastClicksKey += 1;
  const clicksKey = `highlighters:${lastClicksKey}`;
  const { highlighterId } = await link.sendMessage(DecorationsMessageType.ADD_HIGHLIGHTERS, {
    ...highlighters,
    style: wireStyle({
      style: highlighters.style,
      clicksKey
    })
  });

  let isRemoved = false;
  const letGo = holdUntilStop(() => {
    forgetGutterClicks(clicksKey);
    link.notify(DecorationsMessageType.REMOVE_HIGHLIGHTERS, { highlighterId });
  });
  return {
    async remove() {
      if (isRemoved) {
        return;
      }

      isRemoved = true;
      letGo();
      forgetGutterClicks(clicksKey);
      await link.sendMessage(DecorationsMessageType.REMOVE_HIGHLIGHTERS, { highlighterId });
    }
  };
}
