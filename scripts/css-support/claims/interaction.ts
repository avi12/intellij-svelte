import { never, works } from "#scripts/css-support/claim.ts";
import type { Claims } from "#scripts/css-support/claim.ts";

const PICTURE = 'url("data:image/png;base64,iVBORw0KGgo=")';

/** The features of `interaction` whose key alone does not say how to try them. */
export const INTERACTION_CLAIMS: Claims = {
  "css.properties.scroll-marker-group.*": never({
    reason: "a native scroll pane draws no markers of its own, nor a group of them"
  }),
  "css.properties.scroll-marker-group": never({
    reason: "a native scroll pane draws no markers of its own, nor a group of them"
  }),
  "css.properties.color-scheme.only": works("panel { color-scheme: only dark }"),
  "css.properties.cursor.url": works(`panel { cursor: ${PICTURE}, pointer }`),
  "css.properties.cursor.url_positioning_syntax": works(`panel { cursor: ${PICTURE} 4 12, ${PICTURE}, auto }`),
  "css.properties.dynamic-range-limit.dynamic-range-limit-mix_values": works(
    "panel { dynamic-range-limit: dynamic-range-limit-mix(standard 25%, no-limit 75%) }"
  ),
  "css.types.dynamic-range-limit-mix": works(
    "panel { dynamic-range-limit: dynamic-range-limit-mix(constrained 10%, no-limit 90%) }"
  ),
  "css.properties.pointer-events.html_elements": works("button { pointer-events: none }"),
  "css.properties.resize.block_level_support": works("panel { resize: both }"),
  "css.properties.scroll-snap-type.pair": works("scroll-pane { scroll-snap-type: y mandatory }"),
  "css.properties.scroll-target-group.*": never({
    reason:
      "it makes a group of links that name a place in the page, and a link here runs your code instead: call scrollTo() of the scroll pane from its onclick",
    css: "panel { scroll-target-group: auto }"
  })
};
