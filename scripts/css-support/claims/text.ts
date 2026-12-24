import { never, works } from "#scripts/css-support/claim.ts";
import type { Claims } from "#scripts/css-support/claim.ts";

const FACE = 'font-family: Mine; src: url("mine.ttf")';

/** A stylesheet with one more descriptor in an `@font-face` that is complete without it. */
function face(descriptor: string) {
  return works(`@font-face { ${FACE}; ${descriptor} }`);
}

/** A stylesheet with one declaration on a label. */
function label(declaration: string) {
  return works(`label { ${declaration} }`);
}

/** A stylesheet that defines a counter style with one more descriptor. */
function counterStyle(descriptor: string) {
  return works(`@counter-style mine { system: cyclic; symbols: "a" "b"; ${descriptor} }`);
}

/** A stylesheet that defines a palette of a color font with one more descriptor, and uses it. */
function palette(descriptor: string) {
  return works(
    `@font-palette-values --mine { font-family: Mine; ${descriptor} } label { font-family: Mine; font-palette: --mine }`
  );
}

/** A stylesheet that names a feature of a font and uses it. */
function featureValue({ block, use }: { block: string; use: string }) {
  return works(`@font-feature-values Mine { ${block} } label { font-family: Mine; font-variant-alternates: ${use} }`);
}

const PIXELS =
  "Java draws pictures as letters on some systems only: ship a font whose colors are flat layers (COLR version 0)";
const NO_PAGES = "an IDE prints no pages";
const NO_DICTIONARY =
  "the IDE ships no hyphenation dictionary, so a word breaks only where the text has a soft hyphen (&shy;), as in a browser without the dictionary of a language";
const IN_THE_DRAWING = "it is about text inside an SVG drawing: write it in the SVG file itself, where it works";
const NO_SHARED_LINE =
  "no line here holds several texts whose baselines could be matched: use top, middle or bottom, or a length to raise the text";

/** The features of `text` whose key alone does not say how to try them. */
export const TEXT_CLAIMS: Claims = {
  "css.at-rules.counter-style": counterStyle(""),
  "css.at-rules.counter-style.additive-symbols": works(
    "@counter-style dice { system: additive; additive-symbols: 6 F, 1 A }"
  ),
  "css.at-rules.counter-style.fallback": counterStyle("fallback: lower-alpha"),
  "css.at-rules.counter-style.negative": counterStyle('negative: "(" ")"'),
  "css.at-rules.counter-style.pad": counterStyle('pad: 3 "0"'),
  "css.at-rules.counter-style.prefix": counterStyle('prefix: "#"'),
  "css.at-rules.counter-style.range": counterStyle("range: 1 9, 20 infinite"),
  "css.at-rules.counter-style.speak-as": counterStyle("speak-as: auto"),
  "css.at-rules.counter-style.suffix": counterStyle('suffix: ") "'),
  "css.at-rules.counter-style.symbols": counterStyle(""),
  "css.at-rules.counter-style.system": works("@counter-style wide { system: extends decimal; pad: 2 '0' }"),
  "css.types.counter": works("label::before { content: counter(item) }"),
  "css.types.counters": works('label::before { content: counters(item, ".", upper-roman) }'),
  "css.at-rules.font-face": face(""),
  "css.at-rules.font-face.font-family": face(""),
  "css.at-rules.font-face.src": face(""),
  "css.at-rules.font-face.WOFF": works('@font-face { font-family: Mine; src: url("mine.woff") }'),
  "css.at-rules.font-face.WOFF_2": works('@font-face { font-family: Mine; src: url("mine.woff2") format("woff2") }'),
  "css.at-rules.font-face.OpenType_COLRv0": face(""),
  "css.at-rules.font-face.OpenType_COLRv1": never({
    reason:
      "Java draws the flat layers of a color font alone: ship one of COLR version 0, or its letters show in the color of the text"
  }),
  "css.at-rules.font-face.OpenType_CBDT_CBLC": never({ reason: PIXELS }),
  "css.at-rules.font-face.OpenType_SBIX": never({ reason: PIXELS }),
  "css.at-rules.font-face.OpenType_SVG": never({ reason: PIXELS }),
  "css.at-rules.font-face.SVG_fonts": never({
    reason: "every browser but Safari took them out, and Java reads none: convert the font to WOFF2 or TrueType"
  }),
  "css.at-rules.font-face.src.drop_invalid_item": works(
    '@font-face { font-family: Mine; src: url("mine.eot"), url("mine.ttf") }'
  ),
  "css.at-rules.font-face.src.format_keyword": works(
    '@font-face { font-family: Mine; src: url("mine.ttf") format(truetype) }'
  ),
  "css.at-rules.font-face.src.format_variations": works(
    '@font-face { font-family: Mine; src: url("mine.ttf") format("truetype-variations") }'
  ),
  "css.at-rules.font-face.src.tech_keyword": works(
    '@font-face { font-family: Mine; src: url("mine.ttf") format("truetype") tech(variations) }'
  ),
  "css.at-rules.font-face.font-display": face("font-display: swap"),
  "css.at-rules.font-face.unicode-range": face("unicode-range: U+0-7F, U+4??"),
  "css.at-rules.font-face.font-feature-settings": face('font-feature-settings: "ss01"'),
  "css.at-rules.font-face.font-variation-settings": face('font-variation-settings: "wght" 550'),
  "css.at-rules.font-face.ascent-override": face("ascent-override: 90%"),
  "css.at-rules.font-face.descent-override": face("descent-override: 20%"),
  "css.at-rules.font-face.line-gap-override": face("line-gap-override: 0%"),
  "css.at-rules.font-face.size-adjust": face("size-adjust: 105%"),
  "css.at-rules.font-face.font-stretch": face("font-stretch: 75% 100%"),
  "css.at-rules.font-face.font-width": face("font-width: condensed"),
  "css.at-rules.font-face.font-style": face("font-style: oblique 0deg 12deg"),
  "css.at-rules.font-face.font-weight": face("font-weight: 100 900"),
  "css.at-rules.font-face.font-variant": face("font-variant: normal"),
  "css.at-rules.font-feature-values": featureValue({
    block: "@styleset { nice: 1 }",
    use: "styleset(nice)"
  }),
  "css.at-rules.font-feature-values.annotation": featureValue({
    block: "@annotation { boxed: 1 }",
    use: "annotation(boxed)"
  }),
  "css.at-rules.font-feature-values.character-variant": featureValue({
    block: "@character-variant { alpha: 1 2 }",
    use: "character-variant(alpha)"
  }),
  "css.at-rules.font-feature-values.historical-forms": works(
    "@font-feature-values Mine { @historical-forms { old: 1 } }"
  ),
  "css.at-rules.font-feature-values.ornaments": featureValue({
    block: "@ornaments { leaf: 3 }",
    use: "ornaments(leaf)"
  }),
  "css.at-rules.font-feature-values.styleset": featureValue({
    block: "@styleset { nice: 1 4 }",
    use: "styleset(nice)"
  }),
  "css.at-rules.font-feature-values.stylistic": featureValue({
    block: "@stylistic { alt: 1 }",
    use: "stylistic(alt)"
  }),
  "css.at-rules.font-feature-values.swash": featureValue({
    block: "@swash { fancy: 1 }",
    use: "swash(fancy)"
  }),
  "css.properties.font-variant-alternates.annotation": label("font-variant-alternates: annotation(boxed)"),
  "css.properties.font-variant-alternates.character_variant": label("font-variant-alternates: character-variant(a, b)"),
  "css.properties.font-variant-alternates.ornaments": label("font-variant-alternates: ornaments(leaf)"),
  "css.properties.font-variant-alternates.styleset": label("font-variant-alternates: styleset(nice)"),
  "css.properties.font-variant-alternates.stylistic": label("font-variant-alternates: stylistic(alt)"),
  "css.properties.font-variant-alternates.swash": label("font-variant-alternates: swash(fancy)"),
  "css.properties.font-variant.css_fonts_shorthand": label("font-variant: small-caps tabular-nums no-common-ligatures"),
  "css.properties.font-variant.turkic_is": label("font-variant: small-caps"),
  "css.properties.font.font-width_keyword_values": label("font: condensed 14px Roboto"),
  "css.properties.font-size.rem_values": label("font-size: 1.5rem"),
  "css.properties.font-size.math": never({
    reason: "it follows the depth of a MathML formula, and no component draws MathML: use a percentage",
    css: "label { font-size: math }"
  }),
  "css.properties.font-size-adjust.two-values": label("font-size-adjust: cap-height 0.7"),
  "css.properties.font-stretch.percentage": label("font-stretch: 87.5%"),
  "css.properties.font-style.oblique-angle": label("font-style: oblique 20deg"),
  "css.properties.font-weight.number": label("font-weight: 350"),
  "css.at-rules.font-palette-values": palette(""),
  "css.at-rules.font-palette-values.base-palette": palette("base-palette: dark"),
  "css.at-rules.font-palette-values.font-family": palette(""),
  "css.at-rules.font-palette-values.override-colors": palette("override-colors: 0 rgb(255 0 0), 1 navy"),
  "css.properties.font-palette.palette-mix_function": label("font-palette: palette-mix(in oklab, light, dark 30%)"),
  "css.properties.font-palette.animation_computed": label("font-palette: dark; transition: font-palette 1s"),
  "css.properties.content.content_replacement": works(
    'label { content: url("data:image/png;base64,iVBORw0KGgo=") / "Logo" }'
  ),
  "css.properties.content.alt_text": works('label::before { content: "*" / "required" }'),
  "css.properties.content.gradient": works("label::before { content: linear-gradient(rgb(255 0 0), rgb(0 0 255)) }"),
  "css.properties.content.url": works('label::before { content: url("data:image/png;base64,iVBORw0KGgo=") }'),
  "css.properties.content.image-set": works(
    'label::before { content: image-set(url("data:image/png;base64,iVBORw0KGgo=") 1x) }'
  ),
  "css.at-rules.page.*": never({
    reason: NO_PAGES,
    css: "@page { margin: 0 }"
  }),
  "css.properties.break-after.multicol_context.avoid": label("break-after: avoid"),
  "css.properties.break-after.multicol_context.avoid-column": label("break-after: avoid-column"),
  "css.properties.break-after.multicol_context.column": label("break-after: column"),
  "css.properties.break-after.multicol_context": label("break-after: column"),
  "css.properties.break-after.page": never({
    reason: NO_PAGES,
    css: "label { break-after: page }"
  }),
  "css.properties.break-after.avoid-page": never({
    reason: NO_PAGES,
    css: "label { break-after: avoid-page }"
  }),
  "css.properties.break-after.left": never({
    reason: NO_PAGES,
    css: "label { break-after: left }"
  }),
  "css.properties.break-after.right": never({
    reason: NO_PAGES,
    css: "label { break-after: right }"
  }),
  "css.properties.break-after.recto": never({
    reason: NO_PAGES,
    css: "label { break-after: recto }"
  }),
  "css.properties.break-after.verso": never({
    reason: NO_PAGES,
    css: "label { break-after: verso }"
  }),
  "css.properties.break-after.paged_context.*": never({
    reason: NO_PAGES,
    css: "label { break-after: page }"
  }),
  "css.properties.break-after.paged_context": never({
    reason: NO_PAGES,
    css: "label { break-after: page }"
  }),
  "css.properties.break-before.multicol_context.avoid": label("break-before: avoid"),
  "css.properties.break-before.multicol_context.avoid-column": label("break-before: avoid-column"),
  "css.properties.break-before.multicol_context.column": label("break-before: column"),
  "css.properties.break-before.multicol_context": label("break-before: column"),
  "css.properties.break-before.page": never({
    reason: NO_PAGES,
    css: "label { break-before: page }"
  }),
  "css.properties.break-before.avoid-page": never({
    reason: NO_PAGES,
    css: "label { break-before: avoid-page }"
  }),
  "css.properties.break-before.left": never({
    reason: NO_PAGES,
    css: "label { break-before: left }"
  }),
  "css.properties.break-before.right": never({
    reason: NO_PAGES,
    css: "label { break-before: right }"
  }),
  "css.properties.break-before.recto": never({
    reason: NO_PAGES,
    css: "label { break-before: recto }"
  }),
  "css.properties.break-before.verso": never({
    reason: NO_PAGES,
    css: "label { break-before: verso }"
  }),
  "css.properties.break-before.paged_context.*": never({
    reason: NO_PAGES,
    css: "label { break-before: page }"
  }),
  "css.properties.break-before.paged_context": never({
    reason: NO_PAGES,
    css: "label { break-before: page }"
  }),
  "css.properties.break-inside.multicol_context": label("break-inside: avoid"),
  "css.properties.break-inside.multicol_context.avoid-column": label("break-inside: avoid-column"),
  "css.properties.break-inside.avoid-page": never({
    reason: NO_PAGES,
    css: "label { break-inside: avoid-page }"
  }),
  "css.properties.break-inside.paged_context.*": never({
    reason: NO_PAGES,
    css: "label { break-inside: avoid-page }"
  }),
  "css.properties.break-inside.paged_context": never({
    reason: NO_PAGES,
    css: "label { break-inside: avoid-page }"
  }),
  "css.properties.hyphens": label("hyphens: manual"),
  "css.properties.hyphens.auto": label("hyphens: auto"),
  "css.properties.hyphens.*": never({ reason: NO_DICTIONARY }),
  "css.properties.tab-size.length": label("tab-size: 24px"),
  "css.properties.text-box-edge.alphabetic": label("text-box-edge: cap alphabetic"),
  "css.properties.text-box.alphabetic": label("text-box: trim-both cap alphabetic"),
  "css.types.text-edge": label("text-box-edge: cap alphabetic"),
  "css.types.text-edge.alphabetic": label("text-box-edge: text alphabetic"),
  "css.types.text-edge.cap": label("text-box-edge: cap text"),
  "css.types.text-edge.ex": label("text-box-edge: ex text"),
  "css.types.text-edge.text": label("text-box-edge: text text"),
  "css.properties.text-decoration-thickness.percentage": label("text-decoration-thickness: 10%"),
  "css.properties.text-decoration.includes_color-and-style": label("text-decoration: underline wavy rgb(255 0 0)"),
  "css.properties.text-decoration.includes_thickness": label("text-decoration: underline 2px"),
  "css.properties.text-decoration-line.blink": never({
    reason: "text that blinks was taken out of every browser: animate opacity",
    css: "label { text-decoration-line: blink }"
  }),
  "css.properties.text-indent.each-line": label("text-indent: 10px each-line"),
  "css.properties.text-indent.hanging": label("text-indent: 10px hanging"),
  "css.properties.text-overflow.string": label('text-overflow: " more"'),
  "css.properties.text-overflow.two_value_syntax": label("text-overflow: clip ellipsis"),
  "css.properties.text-size-adjust.percentages": label("text-size-adjust: 80%"),
  "css.properties.text-transform.dutch_ij_digraph": label("text-transform: capitalize"),
  "css.properties.text-transform.greek_accented_characters": label("text-transform: uppercase"),
  "css.properties.text-transform.lowercase_sigma": label("text-transform: lowercase"),
  "css.properties.text-transform.turkic_is": label("text-transform: uppercase"),
  "css.properties.text-transform.uppercase_eszett": label("text-transform: uppercase"),
  "css.properties.text-underline-offset.percentage": label("text-underline-offset: 10%"),
  "css.properties.vertical-align.alphabetic": never({
    reason: NO_SHARED_LINE,
    css: "label { vertical-align: alphabetic }"
  }),
  "css.properties.vertical-align.central": never({
    reason: NO_SHARED_LINE,
    css: "label { vertical-align: central }"
  }),
  "css.properties.vertical-align.hanging": never({
    reason: NO_SHARED_LINE,
    css: "label { vertical-align: hanging }"
  }),
  "css.properties.vertical-align.ideographic": never({
    reason: NO_SHARED_LINE,
    css: "label { vertical-align: ideographic }"
  }),
  "css.properties.vertical-align.mathematical": never({
    reason: NO_SHARED_LINE,
    css: "label { vertical-align: mathematical }"
  }),
  "css.properties.word-break.auto-phrase": never({
    reason:
      "it needs a dictionary of Japanese phrases, which the IDE does not have: put a zero width space (U+200B) where a line may break",
    css: "label { word-break: auto-phrase }"
  }),
  "css.properties.white-space.textarea_support": works("text-area { white-space: pre }"),
  "css.properties.letter-spacing.svg_elements": never({ reason: IN_THE_DRAWING }),
  "css.properties.word-spacing.svg_elements": never({ reason: IN_THE_DRAWING }),
  "css.properties.white-space.svg_elements": never({ reason: IN_THE_DRAWING }),
  "css.properties.direction.vertical_slider_direction": works("slider { writing-mode: vertical-lr; direction: rtl }"),
  "css.properties.writing-mode.vertical_oriented_form_controls": works("progress-bar { writing-mode: vertical-lr }"),
  "css.properties.writing-mode.vertical_oriented_table_cells": works("table label { writing-mode: vertical-rl }")
};
