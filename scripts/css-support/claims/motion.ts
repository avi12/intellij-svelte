import { never, works } from "#scripts/css-support/claim.ts";
import type { Claims } from "#scripts/css-support/claim.ts";

const NO_VIEW_TRANSITIONS =
  "a view transition starts when a page calls document.startViewTransition() or goes to another page, and there is neither here: use `transition`, `@starting-style` and `interpolate-size`";
const NO_PATH_ELEMENTS =
  'there is no document whose <path> url(#...) could name: write the way as path("...") or shape()';

/** A transition that follows the curve, which the engine must read. */
function eases(curve: string) {
  return works(`button { transition: opacity 1s ${curve}; animation-timing-function: ${curve} }`);
}

/** An element that moves along the way. */
function moves(way: string) {
  return works(`button { offset-path: ${way}; offset-distance: 50% }`);
}

/** The features of `motion` whose key alone does not say how to try them. */
export const MOTION_CLAIMS: Claims = {
  "css.at-rules.keyframes": works(
    "@keyframes pulse { from { opacity: 0 } 50% { opacity: 1 } to { opacity: 0 } } button { animation: pulse 1s }"
  ),
  "css.at-rules.keyframes.ignore_important_declarations": works(
    "@keyframes pulse { to { opacity: 0 !important; width: 10px } } button { animation: pulse 1s }"
  ),
  "css.at-rules.keyframes.named_range_keyframes": works(
    "@keyframes show { entry 0% { opacity: 0 } entry 100% { opacity: 1 } } button { animation: show; animation-timeline: view() }"
  ),
  "css.at-rules.view-transition": never({
    reason: NO_VIEW_TRANSITIONS,
    css: "@view-transition { navigation: auto }"
  }),
  "css.properties.animation-timeline.scroll": works("button { animation-timeline: scroll(root inline) }"),
  "css.properties.animation-timeline.view": works("button { animation-timeline: view(block 20% auto) }"),
  "css.properties.animation-timing-function.jump": eases("steps(3, jump-both)"),
  "css.properties.offset-path.basic_shape": moves("circle(40px at 50% 50%)"),
  "css.properties.offset-path.path": moves('path("M0 0 L10 10")'),
  "css.properties.offset-path.ray": moves("ray(45deg)"),
  "css.properties.offset-path.url": never({
    reason: NO_PATH_ELEMENTS,
    css: "button { offset-path: url(#way) }"
  }),
  "css.properties.transition-behavior.transitionable_content-visibility": works(
    "button { transition: content-visibility 1s allow-discrete }"
  ),
  "css.properties.transition-behavior.transitionable_display": works(
    "button { transition: display 1s allow-discrete, opacity 1s }"
  ),
  "css.properties.transition-property.IDENT_value": works(
    "button { transition-property: opacity, border-color, --size }"
  ),
  "css.properties.transition-timing-function.jump": eases("steps(3, jump-none)"),
  "css.types.easing-function": eases("ease-in-out"),
  "css.types.easing-function.cubic-bezier": eases("cubic-bezier(0.3, -0.5, 0.7, 1.5)"),
  "css.types.easing-function.linear-function": eases("linear(0, 0.6 20% 60%, 1)"),
  "css.types.easing-function.steps": eases("steps(4)"),
  "css.types.easing-function.steps.jump": eases("steps(4, jump-start)"),
  "css.types.ray": moves("ray(45deg)"),
  "css.types.ray.position": moves("ray(45deg at 10px 20%)"),
  "css.types.ray.size": moves("ray(45deg farthest-corner contain)")
};
