// What a name of CSS does, for the names MDN has no page of or whose page starts with something else, written from the
// drafts of css-values-5, css-fonts-4, css-page-3, css-grid-2, css-forms-1, css-view-transitions-2, selectors-5 and
// filter-effects-1.

/** Where on a sheet of paper the boxes of an `@page` lie, by the name of each at-rule. */
const MARGIN_BOXES = {
  "@top-left-corner": "in the top left corner",
  "@top-left": "at the left of the top margin",
  "@top-center": "in the middle of the top margin",
  "@top-right": "at the right of the top margin",
  "@top-right-corner": "in the top right corner",
  "@right-top": "at the top of the right margin",
  "@right-middle": "in the middle of the right margin",
  "@right-bottom": "at the bottom of the right margin",
  "@bottom-right-corner": "in the bottom right corner",
  "@bottom-right": "at the right of the bottom margin",
  "@bottom-center": "in the middle of the bottom margin",
  "@bottom-left": "at the left of the bottom margin",
  "@bottom-left-corner": "in the bottom left corner",
  "@left-bottom": "at the bottom of the left margin",
  "@left-middle": "in the middle of the left margin",
  "@left-top": "at the top of the left margin"
};

/** The blocks of an `@font-feature-values`, each with the function that uses the names it gives. */
const FEATURE_BLOCKS = {
  "@annotation": "annotated forms, such as circled digits",
  "@character-variant": "variants of single characters",
  "@ornaments": "ornaments",
  "@styleset": "stylistic sets",
  "@stylistic": "stylistic alternates",
  "@swash": "swashes, letters with flourishes"
};

/** The sentences, by name. */
export const SENTENCES: ReadonlyMap<string, string> = new Map([
  ...Object.entries(MARGIN_BOXES).map(
    ([name, place]) => [name, `The box ${place} of a printed page, for a page number or a running title.`] as const
  ),
  ...Object.entries(FEATURE_BLOCKS).map(
    ([name, forms]) => [name, `Gives names to the numbers of a font's ${forms}, for font-variant-alternates.`] as const
  ),
  ["calc-mix()", "Mixes numbers, lengths or other amounts, each by the share given for it."],
  ["cross-origin()", "Sets how a file from another site is asked for: anonymous, or with the user's credentials."],
  ["filter()", "Gives an image with filter functions such as blur() applied to it."],
  ["ident()", "Builds one name out of parts, so a custom name can end in the number of the element."],
  ["inherit()", "Takes the value a custom property has on the parent element, with a fallback after the comma."],
  ["integrity()", "Loads the file of a url() only when its content has the hash given."],
  ["referrer-policy()", "Sets how much of this page's address the request for the file of a url() tells."],
  ["repeat()", "Repeats a part of a list of tracks a number of times, or as often as fits."],
  ["type()", "Names the type an attribute or a custom function's argument is read as, such as type(<length>)."],
  ["::field-content", "The part of a text field that holds the text the user edits."],
  ["::interest-button", "The button the browser adds to an interest source, for showing interest by pressing it."],
  [
    "::view-transition-group-children()",
    "The box that holds the view transition groups nested in the group of the name given."
  ],
  [":heading()", "Matches the headings of the levels listed."],
  [":navigation-source", "Matches the link, button or form that started the navigation under way."]
]);
