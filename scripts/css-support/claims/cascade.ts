import { never, works } from "#scripts/css-support/claim.ts";
import type { Claims } from "#scripts/css-support/claim.ts";

const SHADOW = "a component has no shadow tree: Svelte scopes its styles by a class";
const SOUND = "no component plays sound or video";
const VIEW_TRANSITIONS =
  "there is no document to photograph for a view transition: use `transition` or `@starting-style`";
const ADDRESS = "a tool window has no address with a #fragment to point at an element";
const PAGES = "an IDE prints no pages";
const SCROLL_BOXES = "a native scroll pane draws no buttons, markers or columns of its own beside what it scrolls";
const INTEREST = "no component has an interest target: use `:hover`, or a `Tooltip`";
const FULLSCREEN = "a component cannot take the whole screen: only a window of the IDE can";
const HISTORY = "an IDE keeps no history of the links that were opened: use a class";
const TIMED_TEXT = "no component shows timed text such as captions";
const HEADING = "no component is a heading: give the `Label` a class";
const FIELD_CHECKS = "the fields of an IDE's own windows check neither spelling nor grammar";

const NO_SVG_TEXT = "an SVG is drawn whole from its text: no stylesheet reaches a `<text>` inside it";

/** A rule with a selector the engine must read. */
function selects(selector: string) {
  return works(`${selector} { gap: 1px }`);
}

/** A rule with a selector nothing can match, which the engine must warn about. */
function missesFor(reason: string) {
  return (selector: string) =>
    never({
      reason,
      css: `${selector} { gap: 1px }`
    });
}

/** Styles behind a media query the engine must read. */
function asks(query: string) {
  return works(`@media ${query} { button { gap: 1px } }`);
}

/** Styles behind a container query the engine must read. */
function asksContainer(query: string) {
  return works(`@container ${query} { button { gap: 1px } }`);
}

/** A width the engine must read. */
function measures(value: string) {
  return works(`button { width: ${value} }`);
}

/** The pseudo-classes read from the tree, a component's attributes or the pointer and the keyboard. */
const ANSWERED = [
  "active",
  "any-link",
  "checked",
  "default",
  "defined",
  "disabled",
  "empty",
  "enabled",
  "first-child",
  "first-of-type",
  "focus",
  "focus-visible",
  "focus-within",
  "hover",
  "in-range",
  "indeterminate",
  "invalid",
  "last-child",
  "last-of-type",
  "link",
  "modal",
  "only-child",
  "only-of-type",
  "open",
  "optional",
  "out-of-range",
  "placeholder-shown",
  "popover-open",
  "read-only",
  "read-write",
  "required",
  "root",
  "scope",
  "user-invalid",
  "user-valid",
  "valid"
] as const;

const answered = Object.fromEntries(ANSWERED.map(name => [`css.selectors.${name}.*`, selects(`:${name}`)]));

/** The rest of what a selector is made of. */
const SELECTORS: Claims = {
  ...answered,
  "css.selectors.attribute.*": selects('[id="a" i] > [id="A" s] + [title]'),
  "css.selectors.backdrop": works("dialog::backdrop { background-color: #0008 }"),
  "css.selectors.before.animation_and_transition_support": never({
    reason:
      "the generated content of a component is restyled in one step: it does not move over a transition or an animation yet"
  }),
  "css.selectors.after.animation_and_transition_support": never({
    reason:
      "the generated content of a component is restyled in one step: it does not move over a transition or an animation yet"
  }),
  "css.selectors.marker.animation_and_transition_support": never({
    reason:
      "the generated content of a component is restyled in one step: it does not move over a transition or an animation yet"
  }),
  "css.at-rules.container.anchor_position_queries.*": never({
    reason: "the host does not yet tell the engine which `position-try` fallback is in use"
  }),
  "css.at-rules.container.anchor_position_queries": never({
    reason: "the host does not yet tell the engine which `position-try` fallback is in use"
  }),
  "css.properties.container-type.anchored": never({
    reason: "the host does not yet tell the engine which `position-try` fallback is in use"
  }),
  "css.at-rules.container.scroll-state_queries.snapped": never({
    reason: "a scroll pane does not report which item it snapped to"
  }),
  "css.selectors.first-letter.dutch_ij_digraph": never({
    reason: "`::first-letter` takes one letter, not the pair `ij` that Dutch counts as one"
  }),
  "css.selectors.backdrop.dialog": works("dialog::backdrop { background-color: #0008 }"),
  "css.selectors.backdrop.fullscreen": never({ reason: FULLSCREEN }),
  "css.selectors.backdrop.inherit_from_originating_element": works(
    "dialog { --shade: #0008 } dialog::backdrop { background-color: var(--shade) }"
  ),
  "css.selectors.backdrop.popover": works("popup::backdrop { background-color: #0008 }"),
  "css.selectors.checkmark": works("check-box::checkmark { color: red }"),
  "css.selectors.child": selects("panel > .a"),
  "css.selectors.class": selects(".a\\:b"),
  "css.selectors.descendant": selects("panel .a"),
  "css.selectors.after": works('label::after { content: " *"; color: red }'),
  "css.selectors.before": works('panel::before { content: "a"; padding: 1px }'),
  "css.selectors.dir": selects(":dir(ltr)"),
  "css.selectors.first-letter": works("label::first-letter { color: red }"),
  "css.selectors.first-letter.svg_text_element": never({ reason: NO_SVG_TEXT }),
  "css.selectors.first-line": works("label:first-line { color: red }"),
  "css.selectors.first-line.svg_text_element": never({ reason: NO_SVG_TEXT }),
  "css.selectors.has": selects(".a:has(> .b, + .c)"),
  "css.selectors.id": selects("#a"),
  "css.selectors.indeterminate.checkbox": never({
    reason: "a `CheckBox` is on or off: it has no third state"
  }),
  "css.selectors.invalid.form": selects("dialog:invalid"),
  "css.selectors.is.*": selects(":is(.a, .b)"),
  "css.selectors.lang.*": selects(':lang("*-CH", he)'),
  "css.selectors.list": selects(".a, .b"),
  "css.selectors.marker": works("panel::marker { color: red }"),
  "css.selectors.namespace": works("@namespace ui url(http://www.w3.org/1999/xhtml); ui|button, *|label { gap: 1px }"),
  "css.selectors.nesting.*": works(".a { &.b, .c & { gap: 1px } @scope (& > .d) { & .e { gap: 1px } } }"),
  "css.selectors.next-sibling": selects(".a + .b"),
  "css.selectors.not.*": selects(":not(.a, .b .c)"),
  "css.selectors.nth-child.*": selects(":nth-child(2n + 1 of .a, .b)"),
  "css.selectors.nth-last-child.*": selects(":nth-last-child(-n + 3 of .a)"),
  "css.selectors.nth-last-of-type": selects(":nth-last-of-type(2)"),
  "css.selectors.nth-of-type": selects(":nth-of-type(odd)"),
  "css.selectors.picker": works("combo-box::picker(select) { background-color: black; color: white }"),
  "css.selectors.picker-icon": works("combo-box::picker-icon { color: red } .a::picker-icon { display: none }"),
  "css.selectors.placeholder": works("text-field::placeholder { color: red }"),
  "css.selectors.scope.dom_api": never({ reason: "a component has no `querySelector()`: `bind:this` names one" }),
  "css.selectors.selection": works("text-field::selection { background-color: red; color: white }"),
  "css.selectors.selection.text-decoration": never({
    reason: "a native field paints its selection in two colors, over which it draws no line"
  }),
  "css.selectors.subsequent-sibling": selects(".a ~ .b"),
  "css.selectors.type.*": works("@namespace ui 'http://www.w3.org/1999/xhtml'; button, ui|button { gap: 1px }"),
  "css.selectors.universal.*": selects("*, *|*"),
  "css.selectors.where.*": selects(":where(.a, .b)")
};

const missesHistory = missesFor(HISTORY);
const missesFullscreen = missesFor(FULLSCREEN);
const missesSound = missesFor(SOUND);
const missesShadow = missesFor(SHADOW);
const missesAddress = missesFor(ADDRESS);
const missesPages = missesFor(PAGES);
const missesInterest = missesFor(INTEREST);
const missesHeading = missesFor(HEADING);
const missesViewTransition = missesFor(VIEW_TRANSITIONS);
const missesScrollBox = missesFor(SCROLL_BOXES);
const missesFieldCheck = missesFor(FIELD_CHECKS);

const IMPOSSIBLE_CLASSES: Claims = {
  "css.selectors.active-view-transition": missesViewTransition(":active-view-transition"),
  "css.selectors.active-view-transition-type": missesViewTransition(":active-view-transition-type(slide)"),
  "css.selectors.autofill": missesFor("an IDE never fills in a field by itself")(":autofill"),
  "css.selectors.buffering": missesSound(":buffering"),
  "css.selectors.first": missesPages(":first"),
  "css.selectors.fullscreen.*": missesFullscreen(":fullscreen"),
  "css.selectors.future": missesFor(TIMED_TEXT)(":future"),
  "css.selectors.has-slotted": missesShadow(":has-slotted"),
  "css.selectors.heading": missesHeading(":heading"),
  "css.selectors.headingfunction": missesHeading(":heading(1, 2)"),
  "css.selectors.host": missesShadow(":host"),
  "css.selectors.host-context": missesShadow(":host-context(.a)"),
  "css.selectors.hostfunction": missesShadow(":host(.a)"),
  "css.selectors.interest-source": missesInterest(":interest-source"),
  "css.selectors.interest-target": missesInterest(":interest-target"),
  "css.selectors.left": missesPages(":left"),
  "css.selectors.muted": missesSound(":muted"),
  "css.selectors.navigation-source": missesFor("opening a link navigates no document")(":navigation-source"),
  "css.selectors.past": missesFor(TIMED_TEXT)(":past"),
  "css.selectors.paused": missesSound(":paused"),
  "css.selectors.picture-in-picture": missesFor("a component cannot float in a window of its own over other programs")(
    ":picture-in-picture"
  ),
  "css.selectors.playing": missesSound(":playing"),
  "css.selectors.right": missesPages(":right"),
  "css.selectors.seeking": missesSound(":seeking"),
  "css.selectors.stalled": missesSound(":stalled"),
  "css.selectors.state": missesFor("a component has no custom states: use a class or an `[attribute]`")(":state(on)"),
  "css.selectors.target": missesAddress(":target"),
  "css.selectors.target-after": missesScrollBox(":target-after"),
  "css.selectors.target-before": missesScrollBox(":target-before"),
  "css.selectors.target-current": missesScrollBox(":target-current"),
  "css.selectors.visited.*": missesHistory(":visited"),
  "css.selectors.volume-locked": missesSound(":volume-locked"),
  "css.selectors.xr-overlay": missesFor("an IDE shows no mixed reality")(":xr-overlay")
};

const IMPOSSIBLE_ELEMENTS: Claims = {
  "css.selectors.column.*": missesScrollBox("::column"),
  "css.selectors.cue.*": missesFor(TIMED_TEXT)("::cue(b)"),
  "css.selectors.details-content": missesFor("a `Reveal` is one box: style it, or the component inside it")(
    "::details-content"
  ),
  "css.selectors.field-content": missesFor(
    "a native field has no box around its text apart from itself: style the field"
  )("::field-content"),
  "css.selectors.file-selector-button": missesFor(
    "no component picks files by itself: use a `Button` and `showOpenFilePicker()`"
  )("::file-selector-button"),
  "css.selectors.grammar-error": missesFieldCheck("::grammar-error"),
  "css.selectors.highlight": missesFor(
    "there is no document whose ranges `CSS.highlights` could name: highlight the text of an editor instead"
  )("::highlight(a)"),
  "css.selectors.interest-button": missesInterest("::interest-button"),
  "css.selectors.part": missesShadow("::part(a)"),
  "css.selectors.scroll-button.*": missesScrollBox("::scroll-button(up)"),
  "css.selectors.scroll-marker": missesScrollBox("::scroll-marker"),
  "css.selectors.scroll-marker-group": missesScrollBox("::scroll-marker-group"),
  "css.selectors.slotted": missesShadow("::slotted(a)"),
  "css.selectors.spelling-error": missesFieldCheck("::spelling-error"),
  "css.selectors.target-text": missesAddress("::target-text"),
  "css.selectors.view-transition": missesViewTransition("::view-transition"),
  "css.selectors.view-transition-group": missesViewTransition("::view-transition-group(*)"),
  "css.selectors.view-transition-image-pair.*": missesViewTransition("::view-transition-image-pair(*)"),
  "css.selectors.view-transition-new.*": missesViewTransition("::view-transition-new(*)"),
  "css.selectors.view-transition-old.*": missesViewTransition("::view-transition-old(*)")
};

const AT_RULES: Claims = {
  "css.at-rules.charset": works('@charset "utf-8"; button { gap: 1px }'),
  "css.properties.container-type.weak_containment": works("panel { container-type: inline-size }"),
  "css.at-rules.container": asksContainer("card (width > 20em)"),
  "css.at-rules.container.scroll-state_queries": asksContainer("scroll-state(scrollable)"),
  "css.at-rules.container.scroll-state_queries.scrollable": asksContainer("scroll-state(scrollable: top)"),
  "css.at-rules.container.scroll-state_queries.stuck": asksContainer("scroll-state(stuck: top)"),
  "css.at-rules.container.scroll-state_queries.scrolled": asksContainer("scroll-state(scrolled: block-end)"),
  "css.at-rules.container.container-query_optional": asksContainer("card"),
  "css.at-rules.container.style_queries_for_custom_properties.*": asksContainer("style(--gap > 10px)"),
  "css.at-rules.function.*": works(
    "@function --double(--a <length>: 1px) returns <length> { result: calc(var(--a) * 2) } button { width: --double(2px) }"
  ),
  "css.at-rules.import.*": works(
    '@import url("a.css") layer(base) supports(gap: 1px) (width > 100px); @import "b.css"; button { gap: 1px }'
  ),
  "css.at-rules.layer": works("@layer a, b.c; @layer b { @layer c { button { gap: 1px } } } @layer { a { gap: 1px } }"),
  "css.at-rules.namespace": works('@namespace "http://www.w3.org/1999/xhtml"; button { gap: 1px }'),
  "css.at-rules.property.*": works(
    '@property --size { syntax: "<length>"; inherits: false; initial-value: 0px } button { --size: 2px }'
  ),
  "css.at-rules.scope": works(
    "@scope (.a) to (.b) { :scope { gap: 1px } > .c { gap: 1px } } @scope { .d { gap: 1px } }"
  ),
  "css.at-rules.starting-style": works("panel { opacity: 1; @starting-style { opacity: 0 } }"),
  "css.at-rules.supports.*": works(
    "@supports (gap: 1px) and (not (a: b)) { button { gap: 1px } } @supports named-feature(a) { b { c: d } }"
  ),
  "css.at-rules.supports.at-rule": works("@supports at-rule(@container) { button { gap: 1px } }"),
  "css.at-rules.supports.font-format": works("@supports font-format(opentype) { button { gap: 1px } }"),
  "css.at-rules.supports.font-tech": works("@supports not font-tech(color-COLRv1) { button { gap: 1px } }"),
  "css.at-rules.supports.selector": works("@supports selector(:has(a)) { button { gap: 1px } }")
};

/** The media features, each with a value it can have. */
const MEDIA_VALUES = [
  ["-webkit-device-pixel-ratio", "1"],
  ["-webkit-max-device-pixel-ratio", "2"],
  ["-webkit-min-device-pixel-ratio", "1"],
  ["-webkit-transform-3d", "0"],
  ["any-hover", "hover"],
  ["any-pointer", "coarse"],
  ["aspect-ratio", "16 / 9"],
  ["color", "8"],
  ["color-index", "0"],
  ["device-aspect-ratio", "16 / 9"],
  ["device-height", "1080px"],
  ["device-posture", "folded"],
  ["device-width", "1920px"],
  ["dynamic-range", "high"],
  ["forced-colors", "active"],
  ["grid", "0"],
  ["height", "600px"],
  ["horizontal-viewport-segments", "1"],
  ["hover", "none"],
  ["inverted-colors", "inverted"],
  ["monochrome", "0"],
  ["orientation", "portrait"],
  ["overflow-block", "scroll"],
  ["overflow-inline", "none"],
  ["pointer", "fine"],
  ["prefers-contrast", "more"],
  ["prefers-reduced-motion", "reduce"],
  ["prefers-reduced-transparency", "reduce"],
  ["resolution", "2dppx"],
  ["scripting", "enabled"],
  ["update", "slow"],
  ["vertical-viewport-segments", "1"],
  ["video-dynamic-range", "standard"],
  ["width", "calc(10em * 2)"]
] as const;

const mediaFeatures = Object.fromEntries(
  MEDIA_VALUES.map(([name, value]) => [`css.at-rules.media.${name}`, asks(`(${name}: ${value})`)])
);

const DISPLAY_MODES = [
  "browser",
  "fullscreen",
  "minimal-ui",
  "picture-in-picture",
  "standalone",
  "window-controls-overlay"
] as const;
const displayModes = Object.fromEntries(
  DISPLAY_MODES.map(mode => [`css.at-rules.media.display-mode.${mode}`, asks(`(display-mode: ${mode})`)])
);

const GAMUTS = ["srgb", "p3", "rec2020"] as const;
const gamuts = Object.fromEntries(
  GAMUTS.map(gamut => [`css.at-rules.media.color-gamut.${gamut}`, asks(`(color-gamut: ${gamut})`)])
);

const MEDIA: Claims = {
  ...mediaFeatures,
  ...displayModes,
  ...gamuts,
  "css.at-rules.media": asks("only screen and (min-width: 1px)"),
  "css.at-rules.media.calc": asks("(min-width: calc(10px * 3))"),
  "css.at-rules.media.color-gamut": asks("(color-gamut)"),
  "css.at-rules.media.display-mode": asks("(display-mode)"),
  "css.at-rules.media.media_features": asks("(hover) and (width > 1px)"),
  "css.at-rules.media.media_query_values": asks("not screen, print"),
  "css.at-rules.media.nested-queries": works("@media screen { @media (width > 1px) { button { gap: 1px } } }"),
  "css.at-rules.media.or_syntax": asks("(hover) or (width > 1px)"),
  "css.at-rules.media.prefers-color-scheme": asks("(prefers-color-scheme: dark)"),
  "css.at-rules.media.prefers-color-scheme.respects-inherited-scheme": never({
    reason: "a stylesheet's elements are never a document embedded in another: a `WebView` has its own `color-scheme`"
  }),
  "css.at-rules.media.range_syntax": asks("(1px <= width < 900px)")
};

const TYPES: Claims = {
  "css.types.attr.*": measures("attr(data-size type(<length>), attr(size px, 1px))"),
  "css.types.dashed-function": measures("--double(2px)"),
  "css.types.env.*": measures(
    "calc(env(safe-area-inset-left) + env(titlebar-area-width, 1px) + env(viewport-segment-width 0 0, 1px))"
  ),
  "css.types.flex": works("panel { display: grid; grid-template-columns: 1fr 2fr }"),
  "css.types.global_keywords.*": works(
    "button { all: unset; width: inherit; height: initial; gap: revert; padding: revert-layer; margin: revert-rule }"
  ),
  "css.types.if.*": measures("if(style(--a > 1px): 1px; media(width > 9px): 2px; supports(gap: 1px): 3px; else: 4px)"),
  "css.types.sibling-count": measures("calc(sibling-count() * 1px)"),
  "css.types.sibling-index": measures("calc(sibling-index() * 1px)"),
  "css.types.type": measures("attr(size type(<length> | auto))"),
  "css.types.var": measures("var(--a, var(--b, 1px))"),
  "css.properties.custom-property": works("button { --a: { b: c }; --d: 1px }")
};

/** The features of `cascade` whose key alone does not say how to try them. */
export const CASCADE_CLAIMS: Claims = {
  ...SELECTORS,
  ...IMPOSSIBLE_CLASSES,
  ...IMPOSSIBLE_ELEMENTS,
  ...AT_RULES,
  ...MEDIA,
  ...TYPES
};
