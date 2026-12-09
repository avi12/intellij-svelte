import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { readIconSource } from "#src/ide/ui/icon-source.js";
import { LINE_STATUS_COLORS } from "#src/protocol/areas/editor/markers/decorations.js";
import type { AddHighlighters, HighlighterStyle, LineStatus } from "#src/protocol/areas/editor/markers/decorations.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { trackHighlighterClicks, untrackHighlighterClicks } from "./highlighter-clicks.ts";

/** A press on a gutter icon: the line (from zero) whose icon was pressed. */
export interface GutterClick {
  readonly line: number;
}

/**
 * How highlighters look: `background`, a stripe in the gutter (`gutterColor`, or `lineStatus` for the colours of
 * the editor's own change markers), a `gutterIcon` with its `tooltip`, and the `layer` they are painted on.
 */
export interface HighlightersStyle extends Omit<HighlighterStyle, "gutterIcon" | "isClickable"> {
  /** The stripe of a kind of change, in the theme's colour for it; `gutterColor` wins when both are given. */
  readonly lineStatus?: LineStatus;

  /** An icon in the gutter beside each range: a field of the IDE's icons or an `.svg` or `.png` file of `public/`. */
  readonly gutterIcon?: string;

  /** Called when the gutter icon is pressed, which also makes the pointer a hand over it. */
  readonly onClick?: (click: GutterClick) => void;
}

/** What `addHighlighters` takes: the file, the ranges, and optionally how they look. */
export interface HighlightersOptions extends Omit<AddHighlighters, "style"> {
  readonly style?: HighlightersStyle;
}

function wireStyle(style: HighlightersStyle | undefined) {
  if (!style) {
    return undefined;
  }

  const { lineStatus, gutterIcon, onClick, gutterColor, ...rest } = style;
  const color = gutterColor ?? (lineStatus === undefined ? undefined : LINE_STATUS_COLORS[lineStatus]);
  return {
    ...rest,
    ...(color === undefined ? {} : { gutterColor: color }),
    ...(gutterIcon === undefined ? {} : { gutterIcon: readIconSource(gutterIcon) }),
    ...(onClick === undefined ? {} : { isClickable: true })
  };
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
 *   style: { gutterIcon: "AllIcons.General.Warning", tooltip: "Check this", onClick: ({ line }) => console.log(line) }
 * });
 * await marks.remove();
 * @see https://plugins.jetbrains.com/docs/intellij/editor-components.html
 */
export async function addHighlighters(highlighters: HighlightersOptions) {
  const link = ideLink();
  const onClick = highlighters.style?.onClick;
  const { highlighterId } = await link.sendMessage(MessageType.ADD_HIGHLIGHTERS, {
    ...highlighters,
    style: wireStyle(highlighters.style)
  });
  if (onClick) {
    trackHighlighterClicks({
      highlighterId,
      onClick
    });
  }

  let isRemoved = false;
  const letGo = holdUntilStop(() => {
    untrackHighlighterClicks(highlighterId);
    link.notify(MessageType.REMOVE_HIGHLIGHTERS, { highlighterId });
  });
  return {
    async remove() {
      if (isRemoved) {
        return;
      }

      isRemoved = true;
      letGo();
      untrackHighlighterClicks(highlighterId);
      await link.sendMessage(MessageType.REMOVE_HIGHLIGHTERS, { highlighterId });
    }
  };
}
