import type { HighlighterClick } from "#src/protocol/areas/editor/markers/decorations.js";

type ClickHandler = (click: { readonly line: number }) => void;

const handlers = new Map<number, ClickHandler>();

/** Keeps the handler of a set of highlighters until it is removed. */
export function trackHighlighterClicks({ highlighterId, onClick }: { highlighterId: number; onClick: ClickHandler }) {
  handlers.set(highlighterId, onClick);
}

/** Forgets the handler of a set of highlighters. */
export function untrackHighlighterClicks(highlighterId: number) {
  handlers.delete(highlighterId);
}

/** Hands a press on a gutter icon to the handler of its set; `runPlugin` calls it. */
export function routeHighlighterClick({ highlighterId, line }: HighlighterClick) {
  handlers.get(highlighterId)?.({ line });
}
