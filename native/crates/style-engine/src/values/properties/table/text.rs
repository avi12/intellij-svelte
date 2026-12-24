//! Fonts, text and generated content.

use crate::values::keys::{engine, wire};
use crate::values::properties::table::{DocRow, ImpossibleRow};
use crate::values::properties::Translator::Function;
use crate::values::properties::{inherited, on, plain, Property, DECORATED, TEXTS};
use crate::values::translate::text::{
    breaks, content, decoration, fonts, lines, lists, variants, wrapping, writing,
};
use crate::values::translate::text_shadow;

pub(super) const ROWS: &[(&str, Property)] = &[
    (
        "color",
        inherited(&[wire::COLOR], Function(fonts::text_color)),
    ),
    (
        "font-weight",
        inherited(&[wire::FONT_WEIGHT], Function(fonts::font_weight)),
    ),
    (
        "font-size",
        inherited(&[wire::FONT_SIZE], Function(fonts::font_size)),
    ),
    (
        "font-style",
        inherited(
            &[wire::FONT_STYLE, wire::FONT_SLANT],
            Function(fonts::font_style),
        ),
    ),
    (
        "font-family",
        inherited(
            &[wire::FONT_FAMILY, wire::FONT_FAMILIES],
            Function(fonts::font_family),
        ),
    ),
    (
        "font",
        inherited(
            &[
                wire::FONT_STYLE,
                wire::FONT_WEIGHT,
                wire::FONT_SIZE,
                wire::FONT_FAMILY,
                wire::LINE_HEIGHT,
                wire::LINE_HEIGHT_RATIO,
                wire::FONT_FAMILIES,
                wire::FONT_SLANT,
                wire::FONT_WIDTH,
                wire::FONT_LIGATURES,
                wire::FONT_CAPS,
                wire::FONT_NUMERIC,
                wire::FONT_EAST_ASIAN,
                wire::FONT_ALTERNATES,
                wire::FONT_POSITION,
                wire::FONT_EMOJI,
                wire::FONT_SIZE_ADJUST,
                wire::FONT_KERNING,
                wire::FONT_FEATURES,
                wire::FONT_VARIATIONS,
                wire::FONT_OPTICAL_SIZING,
                wire::FONT_PALETTE,
            ],
            Function(fonts::font),
        ),
    ),
    (
        "font-width",
        inherited(&[wire::FONT_WIDTH], Function(fonts::font_width)),
    ),
    (
        "font-stretch",
        inherited(&[wire::FONT_WIDTH], Function(fonts::font_width)),
    ),
    (
        "font-size-adjust",
        inherited(&[wire::FONT_SIZE_ADJUST], Function(fonts::font_size_adjust)),
    ),
    (
        "font-synthesis",
        inherited(
            &[
                wire::FONT_SYNTHESIS_WEIGHT,
                wire::FONT_SYNTHESIS_STYLE,
                wire::FONT_SYNTHESIS_CAPS,
                wire::FONT_SYNTHESIS_POSITION,
            ],
            Function(fonts::font_synthesis),
        ),
    ),
    (
        "font-synthesis-weight",
        inherited(
            &[wire::FONT_SYNTHESIS_WEIGHT],
            Function(fonts::font_synthesis_weight),
        ),
    ),
    (
        "font-synthesis-style",
        inherited(
            &[wire::FONT_SYNTHESIS_STYLE],
            Function(fonts::font_synthesis_style),
        ),
    ),
    (
        "font-synthesis-small-caps",
        inherited(
            &[wire::FONT_SYNTHESIS_CAPS],
            Function(fonts::font_synthesis_caps),
        ),
    ),
    (
        "font-synthesis-position",
        inherited(
            &[wire::FONT_SYNTHESIS_POSITION],
            Function(fonts::font_synthesis_position),
        ),
    ),
    (
        "font-variant",
        inherited(
            &[
                wire::FONT_LIGATURES,
                wire::FONT_CAPS,
                wire::FONT_NUMERIC,
                wire::FONT_EAST_ASIAN,
                wire::FONT_ALTERNATES,
                wire::FONT_POSITION,
                wire::FONT_EMOJI,
            ],
            Function(variants::font_variant),
        ),
    ),
    (
        "font-variant-ligatures",
        inherited(
            &[wire::FONT_LIGATURES],
            Function(variants::font_variant_ligatures),
        ),
    ),
    (
        "font-variant-caps",
        inherited(&[wire::FONT_CAPS], Function(variants::font_variant_caps)),
    ),
    (
        "font-variant-numeric",
        inherited(
            &[wire::FONT_NUMERIC],
            Function(variants::font_variant_numeric),
        ),
    ),
    (
        "font-variant-east-asian",
        inherited(
            &[wire::FONT_EAST_ASIAN],
            Function(variants::font_variant_east_asian),
        ),
    ),
    (
        "font-variant-alternates",
        inherited(
            &[wire::FONT_ALTERNATES],
            Function(variants::font_variant_alternates),
        ),
    ),
    (
        "font-variant-position",
        inherited(
            &[wire::FONT_POSITION],
            Function(variants::font_variant_position),
        ),
    ),
    (
        "font-variant-emoji",
        inherited(&[wire::FONT_EMOJI], Function(variants::font_variant_emoji)),
    ),
    (
        "font-feature-settings",
        inherited(
            &[wire::FONT_FEATURES],
            Function(variants::font_feature_settings),
        ),
    ),
    (
        "font-variation-settings",
        inherited(
            &[wire::FONT_VARIATIONS],
            Function(variants::font_variation_settings),
        ),
    ),
    (
        "font-kerning",
        inherited(&[wire::FONT_KERNING], Function(variants::font_kerning)),
    ),
    (
        "font-optical-sizing",
        inherited(
            &[wire::FONT_OPTICAL_SIZING],
            Function(variants::font_optical_sizing),
        ),
    ),
    (
        "font-palette",
        inherited(&[wire::FONT_PALETTE], Function(variants::font_palette)),
    ),
    (
        "text-rendering",
        inherited(&[wire::TEXT_RENDERING], Function(variants::text_rendering)),
    ),
    (
        "letter-spacing",
        inherited(&[wire::LETTER_SPACING], Function(lines::letter_spacing)),
    ),
    (
        "word-spacing",
        inherited(&[wire::WORD_SPACING], Function(lines::word_spacing)),
    ),
    (
        "line-height",
        inherited(
            &[wire::LINE_HEIGHT, wire::LINE_HEIGHT_RATIO],
            Function(lines::line_height),
        ),
    ),
    (
        "text-transform",
        inherited(&[wire::TEXT_TRANSFORM], Function(lines::text_transform)),
    ),
    (
        "text-indent",
        inherited(
            &[wire::TEXT_INDENT, wire::TEXT_INDENT_MODE],
            Function(lines::text_indent),
        ),
    ),
    (
        "tab-size",
        inherited(&[wire::TAB_SIZE], Function(lines::tab_size)),
    ),
    (
        "text-shadow",
        inherited(&[wire::TEXT_SHADOW], Function(text_shadow)),
    ),
    (
        "white-space",
        inherited(
            &[
                wire::WHITE_SPACE,
                wire::WHITE_SPACE_COLLAPSE,
                wire::WHITE_SPACE_TRIM,
                wire::TEXT_WRAP_MODE,
            ],
            Function(wrapping::white_space),
        ),
    ),
    (
        "white-space-collapse",
        inherited(
            &[wire::WHITE_SPACE_COLLAPSE],
            Function(wrapping::white_space_collapse),
        ),
    ),
    (
        "white-space-trim",
        on(
            TEXTS,
            &[wire::WHITE_SPACE_TRIM],
            Function(wrapping::white_space_trim),
        ),
    ),
    (
        "text-wrap",
        inherited(
            &[wire::TEXT_WRAP_MODE, wire::TEXT_WRAP_STYLE],
            Function(wrapping::text_wrap),
        ),
    ),
    (
        "text-wrap-mode",
        inherited(&[wire::TEXT_WRAP_MODE], Function(wrapping::text_wrap_mode)),
    ),
    (
        "text-wrap-style",
        inherited(
            &[wire::TEXT_WRAP_STYLE],
            Function(wrapping::text_wrap_style),
        ),
    ),
    (
        "overflow-wrap",
        inherited(&[wire::OVERFLOW_WRAP], Function(wrapping::overflow_wrap)),
    ),
    (
        "word-wrap",
        inherited(&[wire::OVERFLOW_WRAP], Function(wrapping::overflow_wrap)),
    ),
    (
        "word-break",
        inherited(&[wire::WORD_BREAK], Function(wrapping::word_break)),
    ),
    (
        "line-break",
        inherited(&[wire::LINE_BREAK], Function(wrapping::line_break)),
    ),
    (
        "hyphens",
        inherited(&[wire::HYPHENS], Function(wrapping::hyphens)),
    ),
    (
        "hyphenate-character",
        inherited(
            &[wire::HYPHENATE_CHARACTER],
            Function(wrapping::hyphenate_character),
        ),
    ),
    (
        "hyphenate-limit-chars",
        inherited(
            &[wire::HYPHENATE_LIMIT_CHARS],
            Function(wrapping::hyphenate_limit_chars),
        ),
    ),
    (
        "hyphenate-limit-lines",
        inherited(
            &[wire::HYPHENATE_LIMIT_LINES],
            Function(wrapping::hyphenate_limit_lines),
        ),
    ),
    (
        "text-overflow",
        on(
            TEXTS,
            &[wire::TEXT_OVERFLOW],
            Function(wrapping::text_overflow),
        ),
    ),
    (
        "line-clamp",
        on(TEXTS, &[wire::LINE_CLAMP], Function(wrapping::line_clamp)),
    ),
    (
        "-webkit-line-clamp",
        on(TEXTS, &[wire::LINE_CLAMP], Function(wrapping::line_clamp)),
    ),
    (
        "text-align",
        inherited(&[wire::TEXT_ALIGN], Function(wrapping::text_align)),
    ),
    (
        "text-align-last",
        inherited(
            &[wire::TEXT_ALIGN_LAST],
            Function(wrapping::text_align_last),
        ),
    ),
    (
        "text-justify",
        inherited(&[wire::TEXT_JUSTIFY], Function(wrapping::text_justify)),
    ),
    (
        "vertical-align",
        on(
            TEXTS,
            &[wire::VERTICAL_ALIGN],
            Function(wrapping::vertical_align),
        ),
    ),
    (
        "baseline-shift",
        on(
            TEXTS,
            &[wire::VERTICAL_ALIGN],
            Function(wrapping::baseline_shift),
        ),
    ),
    (
        "text-box",
        inherited(
            &[wire::TEXT_BOX_TRIM, wire::TEXT_BOX_EDGE],
            Function(wrapping::text_box),
        ),
    ),
    (
        "text-box-trim",
        on(
            TEXTS,
            &[wire::TEXT_BOX_TRIM],
            Function(wrapping::text_box_trim),
        ),
    ),
    (
        "text-box-edge",
        inherited(&[wire::TEXT_BOX_EDGE], Function(wrapping::text_box_edge)),
    ),
    (
        "hanging-punctuation",
        inherited(
            &[wire::HANGING_PUNCTUATION],
            Function(wrapping::hanging_punctuation),
        ),
    ),
    (
        "text-autospace",
        inherited(&[wire::TEXT_AUTOSPACE], Function(wrapping::text_autospace)),
    ),
    (
        "text-spacing-trim",
        inherited(
            &[wire::TEXT_SPACING_TRIM],
            Function(wrapping::text_spacing_trim),
        ),
    ),
    (
        "text-fit",
        inherited(&[wire::TEXT_FIT], Function(wrapping::text_fit)),
    ),
    (
        "text-size-adjust",
        plain(&[], Function(wrapping::text_size_adjust)),
    ),
    (
        "-webkit-text-size-adjust",
        plain(&[], Function(wrapping::text_size_adjust)),
    ),
    (
        "text-decoration",
        on(
            DECORATED,
            &[
                wire::TEXT_DECORATION,
                wire::TEXT_DECORATION_STYLE,
                wire::TEXT_DECORATION_COLOR,
                wire::TEXT_DECORATION_THICKNESS,
            ],
            Function(decoration::text_decoration),
        ),
    ),
    (
        "text-decoration-line",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION],
            Function(decoration::text_decoration_line),
        ),
    ),
    (
        "text-decoration-style",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION_STYLE],
            Function(decoration::text_decoration_style),
        ),
    ),
    (
        "text-decoration-color",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION_COLOR],
            Function(decoration::text_decoration_color),
        ),
    ),
    (
        "text-decoration-thickness",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION_THICKNESS],
            Function(decoration::text_decoration_thickness),
        ),
    ),
    (
        "text-decoration-inset",
        on(
            DECORATED,
            &[wire::TEXT_DECORATION_INSET],
            Function(decoration::text_decoration_inset),
        ),
    ),
    (
        "text-decoration-skip-ink",
        inherited(
            &[wire::TEXT_DECORATION_SKIP_INK],
            Function(decoration::text_decoration_skip_ink),
        ),
    ),
    (
        "text-underline-offset",
        inherited(
            &[wire::TEXT_UNDERLINE_OFFSET],
            Function(decoration::text_underline_offset),
        ),
    ),
    (
        "text-underline-position",
        inherited(
            &[wire::TEXT_UNDERLINE_POSITION],
            Function(decoration::text_underline_position),
        ),
    ),
    (
        "text-emphasis",
        inherited(
            &[wire::TEXT_EMPHASIS_STYLE, wire::TEXT_EMPHASIS_COLOR],
            Function(decoration::text_emphasis),
        ),
    ),
    (
        "text-emphasis-style",
        inherited(
            &[wire::TEXT_EMPHASIS_STYLE],
            Function(decoration::text_emphasis_style),
        ),
    ),
    (
        "text-emphasis-color",
        inherited(
            &[wire::TEXT_EMPHASIS_COLOR],
            Function(decoration::text_emphasis_color),
        ),
    ),
    (
        "text-emphasis-position",
        inherited(
            &[wire::TEXT_EMPHASIS_POSITION],
            Function(decoration::text_emphasis_position),
        ),
    ),
    (
        "-webkit-text-fill-color",
        inherited(
            &[wire::TEXT_FILL_COLOR],
            Function(decoration::text_fill_color),
        ),
    ),
    (
        "-webkit-text-stroke",
        inherited(
            &[wire::TEXT_STROKE_WIDTH, wire::TEXT_STROKE_COLOR],
            Function(decoration::text_stroke),
        ),
    ),
    (
        "-webkit-text-stroke-width",
        inherited(
            &[wire::TEXT_STROKE_WIDTH],
            Function(decoration::text_stroke_width),
        ),
    ),
    (
        "-webkit-text-stroke-color",
        inherited(
            &[wire::TEXT_STROKE_COLOR],
            Function(decoration::text_stroke_color),
        ),
    ),
    (
        "direction",
        inherited(&[wire::DIRECTION], Function(writing::direction)),
    ),
    (
        "unicode-bidi",
        plain(&[wire::UNICODE_BIDI], Function(writing::unicode_bidi)),
    ),
    (
        "writing-mode",
        inherited(&[wire::WRITING_MODE], Function(writing::writing_mode)),
    ),
    (
        "text-orientation",
        inherited(
            &[wire::TEXT_ORIENTATION],
            Function(writing::text_orientation),
        ),
    ),
    (
        "glyph-orientation-vertical",
        inherited(
            &[wire::TEXT_ORIENTATION],
            Function(writing::glyph_orientation),
        ),
    ),
    (
        "text-combine-upright",
        inherited(&[wire::TEXT_COMBINE], Function(writing::text_combine)),
    ),
    (
        "content",
        plain(
            &[wire::CONTENT, engine::CONTENT_VALUE],
            Function(content::content),
        ),
    ),
    (
        "quotes",
        inherited(&[engine::QUOTES], Function(lists::quotes)),
    ),
    (
        "counter-reset",
        plain(&[engine::COUNTER_RESET], Function(lists::counter_reset)),
    ),
    (
        "counter-increment",
        plain(
            &[engine::COUNTER_INCREMENT],
            Function(lists::counter_increment),
        ),
    ),
    (
        "counter-set",
        plain(&[engine::COUNTER_SET], Function(lists::counter_set)),
    ),
    (
        "list-style",
        inherited(
            &[
                engine::LIST_STYLE_TYPE,
                engine::LIST_STYLE_POSITION,
                engine::LIST_STYLE_IMAGE,
            ],
            Function(lists::list_style),
        ),
    ),
    (
        "list-style-type",
        inherited(&[engine::LIST_STYLE_TYPE], Function(lists::list_style_type)),
    ),
    (
        "list-style-position",
        inherited(
            &[engine::LIST_STYLE_POSITION],
            Function(lists::list_style_position),
        ),
    ),
    (
        "list-style-image",
        inherited(
            &[engine::LIST_STYLE_IMAGE],
            Function(lists::list_style_image),
        ),
    ),
    (
        "break-before",
        plain(&[wire::BREAK_BEFORE], Function(breaks::break_before)),
    ),
    (
        "break-after",
        plain(&[wire::BREAK_AFTER], Function(breaks::break_after)),
    ),
    ("break-inside", plain(&[], Function(breaks::break_inside))),
    (
        "initial-letter",
        on(
            TEXTS,
            &[wire::INITIAL_LETTER],
            Function(lists::initial_letter),
        ),
    ),
];

pub(super) const DOCS: &[DocRow] = &[
    (&["color"], "color, currentColor", "the text color"),
    (&["font-weight"], "normal, bold, bolder, lighter, number", "the face of the family nearest to the weight; without one, bold is drawn from 600"),
    (&["font-size"], "length, %, xx-small to xxx-large, larger, smaller", "the text size; `medium` is the IDE's own 13px"),
    (&["font-style"], "normal, italic, oblique [angle]", "the italic face, or the upright letters leaning by the angle"),
    (&["font-family"], "family names, generic families", "the first family that is installed or that an `@font-face` names; `system-ui` is the IDE's font and `monospace` the editor's"),
    (&["font"], "[style] [weight] [width] <size>[/<line height>] <families>, caption, icon, menu, message-box, small-caption, status-bar", "the longhands in one, or a font of the IDE itself"),
    (&["font-width", "font-stretch"], "normal, condensed, expanded and their steps, %", "the narrower or wider face of the family, where it has one"),
    (&["font-size-adjust"], "none, [metric] number, [metric] from-font", "the size at which the letters of any font are as tall (or wide) as asked"),
    (&["font-synthesis"], "none, weight, style, small-caps, position", "what may be drawn from another face when the font has none of its own"),
    (&["font-synthesis-weight", "font-synthesis-style", "font-synthesis-small-caps", "font-synthesis-position"], "auto, none", "the same, one at a time"),
    (&["font-variant"], "normal, none, words of the properties below", "the `font-variant-*` properties in one"),
    (&["font-variant-ligatures"], "normal, none, common-ligatures, discretionary-ligatures, historical-ligatures, contextual and their `no-` forms", "which letters join into one"),
    (&["font-variant-caps"], "normal, small-caps, all-small-caps, petite-caps, all-petite-caps, unicase, titling-caps", "small capitals, drawn from the large ones when the font has none"),
    (&["font-variant-numeric"], "normal, lining-nums, oldstyle-nums, proportional-nums, tabular-nums, diagonal-fractions, stacked-fractions, ordinal, slashed-zero", "how the font writes digits"),
    (&["font-variant-east-asian"], "normal, jis78, jis83, jis90, jis04, simplified, traditional, full-width, proportional-width, ruby", "which East Asian forms the font uses"),
    (&["font-variant-alternates"], "normal, historical-forms, stylistic(), styleset(), character-variant(), swash(), ornaments(), annotation()", "other forms of the letters, by the names of `@font-feature-values`"),
    (&["font-variant-position"], "normal, sub, super", "the font's own subscript and superscript letters, or smaller ones raised or lowered"),
    (&["font-variant-emoji"], "normal, text, emoji, unicode", "whether a symbol that has both is an emoji or a letter"),
    (&["font-feature-settings"], "normal, \"tag\" [number, on, off], ...", "the OpenType features of the font by their tags"),
    (&["font-variation-settings"], "normal, \"tag\" number, ...", "the axes of a variable font that an `@font-face` ships"),
    (&["font-kerning"], "auto, normal, none", "whether pairs of letters move closer; `auto` is what the IDE does"),
    (&["font-optical-sizing"], "auto, none", "whether a variable font with an optical size follows the text size"),
    (&["font-palette"], "normal, light, dark, --name", "the colors of a color font that an `@font-face` ships, or those of `@font-palette-values`"),
    (&["text-rendering"], "auto, optimizeSpeed, optimizeLegibility, geometricPrecision", "whether kerning and ligatures are used, and whether letters sit on whole pixels"),
    (&["letter-spacing"], "normal, length", "the space between letters"),
    (&["word-spacing"], "normal, length", "wider or narrower spaces between words, on the same components as `text-transform`"),
    (&["line-height"], "normal, number, %, length", "the height of a line of text, on labels, links, buttons, check boxes and the text inputs"),
    (&["text-transform"], "none, uppercase, lowercase, capitalize, full-width, full-size-kana, math-auto", "the letters the text of a label, a link, a button, a check box or a radio is shown in; the value stays as written"),
    (&["text-indent"], "length, %, with hanging or each-line", "the space before the first line, or before every other line"),
    (&["tab-size"], "number, length", "how wide a tab is"),
    (&["text-shadow"], "none, <x> <y> [blur] [color], ...", "shadows behind the text of a label, a link, a check box or a radio"),
    (&["white-space"], "normal, nowrap, pre, pre-wrap, pre-line, break-spaces", "what spaces and line breaks do; a label is one line until it asks for `normal` or another keyword that wraps"),
    (&["white-space-collapse"], "collapse, preserve, preserve-breaks, preserve-spaces, break-spaces", "whether runs of spaces and line breaks are kept"),
    (&["white-space-trim"], "none, discard-before, discard-after, discard-inner", "the spaces at the ends of the text"),
    (&["text-wrap"], "wrap, nowrap, balance, pretty, stable", "whether the text wraps and how its lines are filled"),
    (&["text-wrap-mode"], "wrap, nowrap", "whether the text wraps"),
    (&["text-wrap-style"], "auto, balance, pretty, stable", "lines of even width, or no last line of one short word"),
    (&["overflow-wrap", "word-wrap"], "normal, break-word, anywhere", "whether a word longer than the line breaks"),
    (&["word-break"], "normal, break-all, keep-all, break-word", "where a word may break"),
    (&["line-break"], "auto, loose, normal, strict, anywhere", "the rules of East Asian line breaks"),
    (&["hyphens"], "manual, none, auto", "a line may break at the soft hyphens of the text; the IDE ships no hyphenation dictionary, so `auto` does the same"),
    (&["hyphenate-character"], "auto, string", "what is shown where a word is broken"),
    (&["hyphenate-limit-chars"], "auto, one to three numbers", "the shortest word that is broken, and the fewest letters before and after the break"),
    (&["hyphenate-limit-lines"], "no-limit, number", "how many lines in a row may end in a broken word"),
    (&["text-overflow"], "clip, ellipsis, string, two of them", "what is shown where a line is cut; a component cuts with an ellipsis by itself"),
    (&["line-clamp", "-webkit-line-clamp"], "none, number", "the most lines shown, the last one cut with an ellipsis"),
    (&["text-align"], "start, center, end, left, right, justify, match-parent", "where the text sits in a label, a link, a button, a check box or a one-line input"),
    (&["text-align-last"], "auto, start, end, left, right, center, justify", "where the last line of a wrapped text sits"),
    (&["text-justify"], "auto, none, inter-word, inter-character", "which gaps grow in a justified line"),
    (&["vertical-align"], "baseline, top, middle, bottom, text-top, text-bottom, sub, super, length, %", "where the text sits in a box taller than it, or how far it is raised"),
    (&["baseline-shift"], "sub, super, length, %", "how far the text is raised"),
    (&["text-box"], "normal, trim-start, trim-end, trim-both, with an edge", "the room above the capitals and below the baseline taken off"),
    (&["text-box-trim"], "none, trim-start, trim-end, trim-both", "which end of the text is trimmed"),
    (&["text-box-edge"], "auto, text, cap, ex, alphabetic", "what it is trimmed to"),
    (&["hanging-punctuation"], "none, first, last, force-end, allow-end", "punctuation that hangs outside the lines, in the padding"),
    (&["text-autospace"], "normal, auto, no-autospace, ideograph-alpha, ideograph-numeric, insert", "the gap between ideographs and the letters and digits beside them"),
    (&["text-spacing-trim"], "normal, space-all, space-first, trim-start", "the empty half of full-width punctuation"),
    (&["text-fit"], "none, grow, shrink, with a target and a limit", "letters that grow or shrink until the text fills its box"),
    (&["text-size-adjust", "-webkit-text-size-adjust"], "auto, none, %", "nothing, as in a desktop browser: only a phone enlarges text by itself"),
    (&["text-decoration"], "the line, style, color and thickness", "a line under, over or through the text of a link, a label, a button, a check box or a text input; on a panel, of the labels, links, check boxes and radios in it"),
    (&["text-decoration-line"], "none, underline, overline, line-through, spelling-error, grammar-error", "which lines; the two errors are the IDE's own marks"),
    (&["text-decoration-style"], "solid, double, dotted, dashed, wavy", "how the lines are drawn"),
    (&["text-decoration-color"], "color", "their color"),
    (&["text-decoration-thickness"], "auto, from-font, length, %", "how thick they are"),
    (&["text-decoration-inset"], "auto, one or two lengths", "how much shorter they are than the text"),
    (&["text-decoration-skip-ink"], "auto, none, all", "whether they leave a gap where a letter crosses them"),
    (&["text-underline-offset"], "auto, length, %", "how far the underline is below the text"),
    (&["text-underline-position"], "auto, from-font, under, left, right", "which place the underline starts from"),
    (&["text-emphasis"], "a mark and a color", "`text-emphasis-style` and `text-emphasis-color` in one"),
    (&["text-emphasis-style"], "none, filled or open, with dot, circle, double-circle, triangle or sesame, string", "a mark beside every character"),
    (&["text-emphasis-color"], "color", "its color"),
    (&["text-emphasis-position"], "auto, over or under, with right or left", "the side it is on"),
    (&["-webkit-text-fill-color"], "color", "the color that fills the letters"),
    (&["-webkit-text-stroke"], "<width> <color>", "a line around every letter"),
    (&["-webkit-text-stroke-width"], "length, thin, medium, thick", "its width"),
    (&["-webkit-text-stroke-color"], "color", "its color"),
    (&["direction"], "ltr, rtl", "which way the text and the children of a panel run"),
    (&["unicode-bidi"], "normal, embed, isolate, bidi-override, isolate-override, plaintext", "how letters of the two directions are ordered"),
    (&["writing-mode"], "horizontal-tb, vertical-rl, vertical-lr, sideways-rl, sideways-lr", "a label, a link, a button, a check box or a radio whose text runs down or up"),
    (&["text-orientation"], "mixed, upright, sideways", "whether the letters of a vertical text stand"),
    (&["glyph-orientation-vertical"], "auto, 0, 90", "the first name of `text-orientation`"),
    (&["text-combine-upright"], "none, all", "a vertical text set in the square of one letter"),
    (&["content"], "strings, attr(name), counter(), counters(), quotes, url(), gradients, none, / alternative text", "the generated content of a `::before`, an `::after` or a `::marker`"),
    (&["quotes"], "auto, none, pairs of strings", "what `open-quote` and `close-quote` write at each depth"),
    (&["counter-reset"], "none, names with numbers, reversed(name)", "counters that start at an element"),
    (&["counter-increment"], "none, names with numbers", "counters that go on at an element"),
    (&["counter-set"], "none, names with numbers", "counters given a value at an element"),
    (&["list-style"], "type, position, picture", "the three below in one"),
    (&["list-style-type"], "none, a counter style, a string, symbols()", "the mark of an element with `display: list-item`"),
    (&["list-style-position"], "inside, outside", "whether the mark is in the text or before the box"),
    (&["list-style-image"], "none, url(), gradients", "a picture in place of the mark"),
    (&["break-before"], "auto, avoid, column", "in a panel with columns, whether a child starts a new one or stays with the child before it"),
    (&["break-after"], "auto, avoid, column", "the same for the child after it"),
    (&["break-inside"], "auto, avoid", "nothing more: a component is never cut between two columns"),
    (&["initial-letter"], "normal, lines, lines it sinks", "how tall `::first-letter` is, and how many lines it goes down"),
];

pub(super) const IMPOSSIBLE: &[ImpossibleRow] = &[
    (&["page-break-before", "page-break-after", "page-break-inside"], "an IDE prints no pages: for the columns of a panel, write break-before, break-after or break-inside"),
    (&["page", "orphans", "widows"], "an IDE prints no pages, so there is no page to name or to keep lines together on"),
    (&["ruby-align", "ruby-overhang", "ruby-position"], "a component's text has no <ruby> inside it to set above the letters: put a small label over the text"),
    (&["math-depth", "math-shift", "math-style"], "they size and place the parts of a MathML formula, and no component draws MathML: use an SVG picture or a web view"),
    (&["alignment-baseline", "baseline-source", "dominant-baseline"], "every component is a box of its own, so no line holds several texts whose baselines could be matched: use align-items on the panel around them, or vertical-align to raise a text"),
    (&["text-anchor"], "it places text inside an SVG drawing: write it in the SVG file itself, where it works"),
    (&["font-language-override"], "Java shapes text by its letters alone and takes no language for a font: name the forms of the language with font-feature-settings"),
    (&["wrap-inside", "wrap-before", "wrap-after"], "they keep parts of one paragraph together, and a component's text is a paragraph of its own: use flex-wrap on the panel around it"),
];

/// The breaks between printed pages and between regions, which no browser lays out any more.
const PAGE_BREAKS: &[&str] = &[
    "page",
    "avoid-page",
    "left",
    "right",
    "recto",
    "verso",
    "region",
    "avoid-region",
];

/// Values no text can have here, and why: the property, any word that is why, and the reason.
pub(crate) const IMPOSSIBLE_WORDS: &[(&str, &[&str], &str)] = &[
    ("break-before", PAGE_BREAKS, "an IDE prints no pages: write column for a new column of the panel"),
    ("break-after", PAGE_BREAKS, "an IDE prints no pages: write column for a new column of the panel"),
    ("break-inside", PAGE_BREAKS, "an IDE prints no pages, and a component is never cut between two columns"),
    ("vertical-align", &["alphabetic", "central", "hanging", "ideographic", "mathematical"], "no line here holds several texts whose baselines could be matched: use top, middle or bottom, or a length to raise the text"),
    ("text-decoration-line", &["blink"], "text that blinks was taken out of every browser: animate opacity"),
    ("text-decoration", &["blink"], "text that blinks was taken out of every browser: animate opacity"),
    ("word-break", &["auto-phrase"], "it needs a dictionary of Japanese phrases, which the IDE does not have: put a zero width space (U+200B) where a line may break"),
    ("font-size", &["math"], "it follows the depth of a MathML formula, and no component draws MathML: use a percentage"),
];

/// The keys a declaration puts back when it does not name them, `None` when the property puts none back.
pub(crate) fn overruled_in_text(property: &str) -> Option<&'static [&'static str]> {
    Some(match property {
        "font" => &[
            wire::FONT_LIGATURES,
            wire::FONT_CAPS,
            wire::FONT_NUMERIC,
            wire::FONT_EAST_ASIAN,
            wire::FONT_ALTERNATES,
            wire::FONT_POSITION,
            wire::FONT_EMOJI,
            wire::FONT_SIZE_ADJUST,
            wire::FONT_KERNING,
            wire::FONT_FEATURES,
            wire::FONT_VARIATIONS,
            wire::FONT_OPTICAL_SIZING,
            wire::FONT_PALETTE,
            wire::FONT_FAMILIES,
            wire::FONT_SLANT,
            wire::FONT_WIDTH,
            wire::LINE_HEIGHT,
            wire::LINE_HEIGHT_RATIO,
        ],
        "font-family" => &[wire::FONT_FAMILIES],
        "font-style" => &[wire::FONT_SLANT],
        "text-indent" => &[wire::TEXT_INDENT_MODE],
        "white-space" => &[
            wire::WHITE_SPACE_COLLAPSE,
            wire::WHITE_SPACE_TRIM,
            wire::TEXT_WRAP_MODE,
        ],
        "text-decoration" => &[
            wire::TEXT_DECORATION_STYLE,
            wire::TEXT_DECORATION_COLOR,
            wire::TEXT_DECORATION_THICKNESS,
        ],
        "content" => &[engine::CONTENT_VALUE],
        _ => return None,
    })
}
