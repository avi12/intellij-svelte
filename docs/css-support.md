# What of the web's CSS works

Every CSS feature a current browser has, and whether the components of a plugin have it too. The list is the
`web-features` package's, each answer is the engine's own, and a feature without one fails the tests: this page is
written by `bun run gen:css-support`

A feature that cannot work is a warning that says why, when the plugin is built and when it runs; it never fails a build

<!-- prettier-ignore-start -->
## Selectors, at-rules and the cascade

| Feature | Works | What does not, and why |
| --- | --- | --- |
| ::backdrop | yes | |
| ::before and ::after | partly | `after animation_and_transition_support`, `before animation_and_transition_support`: the generated content of a component is restyled in one step: it does not move over a transition or an animation yet |
| ::column | no | a native scroll pane draws no buttons, markers or columns of its own beside what it scrolls |
| ::details-content | no | a `Reveal` is one box: style it, or the component inside it |
| ::field-content | no | a native field has no box around its text apart from itself: style the field |
| ::file-selector-button | no | no component picks files by itself: use a `Button` and `showOpenFilePicker()` |
| ::first-letter | partly | `first-letter dutch_ij_digraph`: `::first-letter` takes one letter, not the pair `ij` that Dutch counts as one; `first-letter svg_text_element`: an SVG is drawn whole from its text: no stylesheet reaches a `<text>` inside it |
| ::first-line | partly | `first-line svg_text_element`: an SVG is drawn whole from its text: no stylesheet reaches a `<text>` inside it |
| ::marker | partly | `marker animation_and_transition_support`: the generated content of a component is restyled in one step: it does not move over a transition or an animation yet |
| ::placeholder | yes | |
| ::scroll-button | no | a native scroll pane draws no buttons, markers or columns of its own beside what it scrolls |
| ::selection | yes | |
| ::spelling-error and ::grammar-error | no | the fields of an IDE's own windows check neither spelling nor grammar |
| ::target-text | no | a tool window has no address with a #fragment to point at an element |
| :autofill | no | an IDE never fills in a field by itself |
| :default | yes | |
| :dir() | yes | |
| :empty | yes | |
| :focus-visible | yes | |
| :focus-within | yes | |
| :has-slotted | no | a component has no shadow tree: Svelte scopes its styles by a class |
| :has() | yes | |
| :host-context() | no | a component has no shadow tree: Svelte scopes its styles by a class |
| :indeterminate | partly | `indeterminate checkbox`: a `CheckBox` is on or off: it has no third state |
| :is() | yes | |
| :lang() | yes | |
| :modal | yes | |
| :navigation-source | no | opening a link navigates no document |
| :not() | yes | |
| :nth-child() | yes | |
| :nth-child() of <selector> | yes | |
| :nth-of-type() pseudo-classes | yes | |
| :open | yes | |
| :placeholder-shown | yes | |
| :read-only and :read-write | yes | |
| :root | yes | |
| :scope (pseudo-class) | partly | `scope dom_api`: a component has no `querySelector()`: `bind:this` names one |
| :state() | no | a component has no custom states: use a class or an `[attribute]` |
| :target | no | a tool window has no address with a #fragment to point at an element |
| :user-valid and :user-invalid | yes | |
| :where() | yes | |
| @charset | yes | |
| @function | yes | |
| @import | yes | |
| @namespace | yes | |
| @scope | yes | |
| @starting-style | yes | |
| @supports | yes | |
| @supports (compatibility prefix) | yes | |
| <slot> | no | a component has no shadow tree: Svelte scopes its styles by a class |
| Active view transition | no | there is no document to photograph for a view transition: use `transition` or `@starting-style` |
| all | yes | |
| Anchor position container queries | no | the host does not yet tell the engine which `position-try` fallback is in use |
| at-rule() | yes | |
| attr() | yes | |
| attr() (content only) | yes | |
| Autonomous custom elements | yes | |
| Cascade layers | yes | |
| Case-insensitive attribute selector | yes | |
| Case-sensitive attribute selector | yes | |
| color-gamut media query | yes | |
| Container queries (size) | yes | |
| Container scroll-state queries | partly | `container scroll-state_queries snapped`: a scroll pane does not report which item it snapped to |
| Container style queries | yes | |
| Custom highlights | no | there is no document whose ranges `CSS.highlights` could name: highlight the text of an editor instead |
| Custom properties | yes | |
| Customizable <select> | yes | |
| Device media queries | yes | |
| Device posture | yes | |
| display-mode media query | yes | |
| DOM overlays for WebXR | no | an IDE shows no mixed reality |
| dynamic-range media query | yes | |
| Forced colors | yes | |
| Form validity pseudo-classes | yes | |
| Fullscreen API | no | a component cannot take the whole screen: only a window of the IDE can |
| Grid | yes | |
| Heading pseudo-classes | no | no component is a heading: give the `Label` a class |
| Host | no | a component has no shadow tree: Svelte scopes its styles by a class |
| if() | yes | |
| inherit | yes | |
| initial | yes | |
| Input selectors | yes | |
| Interaction media queries | yes | |
| Interest invokers | no | no component has an interest target: use `:hover`, or a `Tooltip` |
| inverted-colors media query | yes | |
| Link selectors | partly | `visited`, `visited not_match_link`, `visited privacy_measures`: an IDE keeps no history of the links that were opened: use a class |
| Media element pseudo-classes | no | no component plays sound or video |
| Media queries | yes | |
| Media query range syntax | yes | |
| Name-only container queries | yes | |
| named-feature() | yes | |
| Nesting | yes | |
| Overflow media queries | yes | |
| Page selectors | no | an IDE prints no pages |
| Picture-in-picture (video) | partly | `picture-in-picture`: a component cannot float in a window of its own over other programs |
| Popover | yes | |
| prefers-color-scheme media query | partly | `media prefers-color-scheme respects-inherited-scheme`: a stylesheet's elements are never a document embedded in another: a `WebView` has its own `color-scheme` |
| prefers-contrast media query | yes | |
| prefers-reduced-motion media query | yes | |
| prefers-reduced-transparency media query | yes | |
| Range syntax for style queries | yes | |
| Registered custom properties | yes | |
| resolution media query | yes | |
| resolution media query (compatibility prefixes) | yes | |
| revert | yes | |
| revert-rule | yes | |
| Safe area inset environment variables | yes | |
| scripting media query | yes | |
| Scroll marker target pseudo-classes | no | a native scroll pane draws no buttons, markers or columns of its own beside what it scrolls |
| Scroll markers | no | a native scroll pane draws no buttons, markers or columns of its own beside what it scrolls |
| Selectors (core) | yes | |
| Shadow parts | no | a component has no shadow tree: Svelte scopes its styles by a class |
| sibling-count() and sibling-index() | yes | |
| text-decoration in ::selection | no | a native field paints its selection in two colors, over which it draws no line |
| Time-relative pseudo-selectors | no | no component shows timed text such as captions |
| unset | yes | |
| Update frequency media query | yes | |
| User action pseudo-classes | yes | |
| video-dynamic-range media query | yes | |
| View transitions | no | there is no document to photograph for a view transition: use `transition` or `@starting-style` |
| Viewport segments | yes | |
| WebVTT | no | no component shows timed text such as captions |
| Window Controls Overlay | yes | |

## Values, functions and colors

| Feature | Works | What does not, and why |
| --- | --- | --- |
| 2D transforms | yes | |
| abs() and sign() | yes | |
| AccentColor and AccentColorText | yes | |
| alpha() | yes | |
| Animations (CSS) | yes | |
| calc() | yes | |
| calc() keywords | yes | |
| cap unit | yes | |
| ch unit | yes | |
| Color | yes | |
| color-mix() | yes | |
| color-mix() with three or more colors | yes | |
| color() | yes | |
| Container queries (size) | yes | |
| Content | yes | |
| contrast-color() | yes | |
| currentColor | yes | |
| em unit | yes | |
| ex unit | yes | |
| Exponential functions (CSS) | yes | |
| HSL | yes | |
| HWB | yes | |
| ic unit | yes | |
| ident() | yes | |
| Lab and LCH | yes | |
| lh unit | yes | |
| light-dark() | yes | |
| light-dark() image values | yes | |
| Media queries | yes | |
| min(), max(), and clamp() | yes | |
| Named colors | yes | |
| Oklab and OkLCh | yes | |
| opacity | yes | |
| overflow | yes | |
| overflow: clip | yes | |
| overflow: overlay | yes | |
| progress() | yes | |
| Q unit | yes | |
| random-item() | yes | |
| random() | yes | |
| rcap unit | yes | |
| rch unit | yes | |
| Relative colors | yes | |
| rem | yes | |
| resolution media query | yes | |
| rex unit | yes | |
| RGB | yes | |
| ric unit | yes | |
| rlh unit | yes | |
| round(), mod(), and rem() | yes | |
| Small, large, and dynamic viewport units | yes | |
| System colors | yes | |
| Trigonometric functions (CSS) | yes | |
| Viewport units | yes | |
| Width and height | yes | |
| z-index | yes | |

## Layout and sizes

| Feature | Works | What does not, and why |
| --- | --- | --- |
| Absolute positioning | yes | |
| align-content in block layouts | yes | |
| Anchor positioning | yes | |
| aspect-ratio | yes | |
| box-sizing | yes | |
| calc-size() | yes | |
| contain | yes | |
| contain-intrinsic-size | yes | |
| content-visibility | yes | |
| Display | partly | `display none option_is_hidden`: the choices of a combo box are data, not elements: leave the choice out of its items |
| display animation | yes | |
| display: contents | yes | |
| display: flow-root | yes | |
| display: list-item | partly | `display list-item legend-support`: no component of an IDE is a legend: a group of fields takes its name from a label |
| display: ruby | no | Swing cannot set small text above the letters it belongs to: put a label over another in a column |
| display: table | yes | |
| field-sizing | yes | |
| fit-content | yes | |
| flex-wrap: balance | yes | |
| Flexbox | yes | |
| Flexbox gap | yes | |
| flow-start and flow-end | yes | |
| Grid | yes | |
| Grid lanes | yes | |
| Inline-size containment | yes | |
| justify-self in block layouts | yes | |
| Layout containment | yes | |
| Logical properties | yes | |
| margin | yes | |
| margin-trim | yes | |
| MathML | no | Swing has no layout for formulas: draw the formula in a web view, or as a picture |
| Min and max width and height | yes | |
| min-content and max-content | yes | |
| Multi-column layout | yes | |
| overflow | partly | `overflow-x visible`, `overflow-y visible`, `overflow visible`: Swing clips every element to its own bounds, so content past them is cut as with hidden |
| overflow-anchor | yes | |
| overflow-clip-margin | no | Swing clips every element to its own bounds, so nothing shows past them: give the panel a padding |
| overflow: clip | yes | |
| overflow: overlay | yes | |
| padding | yes | |
| Paint containment | yes | |
| reading-flow | yes | |
| Size containment | yes | |
| stretch | yes | |
| Style containment | yes | |
| Tables | yes | |
| Two-value display property | yes | |
| visibility | yes | |
| Width and height | yes | |
| zoom | yes | |

## Grids, columns and positions

| Feature | Works | What does not, and why |
| --- | --- | --- |
| Absolute positioning | yes | |
| Anchor positioning | yes | |
| Anchor positioning animations and transitions | yes | |
| Anchor positioning transforms | yes | |
| anchors-valid and anchors-visible | yes | |
| column-fill | yes | |
| column-span | yes | |
| column-wrap | yes | |
| Fixed positioning | yes | |
| Flexbox | yes | |
| Flexbox gap | yes | |
| float and clear | yes | |
| Gap decorations | yes | |
| Grid | yes | |
| Grid animation | yes | |
| Grid lanes | yes | |
| Logical properties | yes | |
| Multi-column layout | yes | |
| overlay | no | a popup is a window of its own here, which the IDE takes away as it closes, so nothing is kept on top while it goes: let what is inside it move before you close it |
| Physical properties | yes | |
| Position | yes | |
| Relative positioning | yes | |
| shape-outside | yes | |
| Static positioning | yes | |
| Sticky positioning | partly | `position position_sticky_table_elements`: a table here is the IDE's own, not one built of rows and cells an author can style: its header stays in view by itself |
| Subgrid | yes | |
| SVG | no | the IDE's own SVG renderer does not read it |
| z-index | yes | |

## Backgrounds, borders, shapes and effects

| Feature | Works | What does not, and why |
| --- | --- | --- |
| @font-face | yes | |
| 2D transforms | yes | |
| 3D transforms | yes | |
| Animatable clipping paths | yes | |
| backdrop-filter | yes | |
| background | yes | |
| background-attachment | yes | |
| background-blend-mode | yes | |
| background-clip | yes | |
| background-clip: border-area | yes | |
| background-clip: text | yes | |
| background-color | yes | |
| background-image | yes | |
| background-origin | yes | |
| background-position | yes | |
| background-repeat | yes | |
| background-size | yes | |
| Border images | yes | |
| border-radius | yes | |
| border-shape | yes | |
| Borders | yes | |
| box-decoration-break | no | a component's box is always whole: nothing here breaks one across lines, columns or pages |
| box-shadow | yes | |
| clip | yes | |
| Clip path boxes | yes | |
| clip-path | yes | |
| Conic gradients | yes | |
| corner-shape | yes | |
| crisp-edges | yes | |
| cross-fade() | yes | |
| cross-origin() for url() | no | a stylesheet's pictures are the plugin's own files, read as the plugin is built, so no request is made that this could change |
| currentColor | yes | |
| filter | yes | |
| filter() | yes | |
| Gradient interpolation | yes | |
| Gradients | yes | |
| image-orientation | yes | |
| image-rendering | yes | |
| image-rendering: smooth | yes | |
| image-set() | yes | |
| Individual transform properties | yes | |
| integrity() for url() | no | a stylesheet's pictures are the plugin's own files, read as the plugin is built, so no request is made that this could change |
| isolation | yes | |
| Logical properties | yes | |
| mask-border | yes | |
| mask-type | no | it styles an SVG's <mask> element, which no component is: write it inside the SVG, or use mask-mode for a mask-image |
| Masks | partly | `mask-image svg_masks`: there is no document whose SVG elements url(#...) could name: use the shapes of clip-path, a picture as mask-image, or the filter functions |
| mix-blend-mode | yes | |
| object-fit | yes | |
| object-position | yes | |
| object-view-box | yes | |
| opacity | yes | |
| Opacity (SVG) | yes | |
| outline | yes | |
| Outlines | yes | |
| paint-order | yes | |
| paint() | no | a paint worklet is a script a browser runs: draw it in a <canvas>, or write it as a gradient or an SVG file |
| path() | partly | `basic-shape path d`: a picture's shapes are not elements a stylesheet reaches: write the path inside the SVG |
| polygon() round keyword | yes | |
| rect() and xywh() | yes | |
| referrer-policy() for url() | no | a stylesheet's pictures are the plugin's own files, read as the plugin is built, so no request is made that this could change |
| shape() | yes | |
| shapes | yes | |
| SVG | partly | `clip-rule`, `clip-rule evenodd`, `clip-rule nonzero`, `color-interpolation`, `color-interpolation auto`, `color-interpolation linearGradient`, `color-interpolation linearRGB`, `color-interpolation sRGB`: the IDE's own SVG renderer does not read it; `cx`, `cy`, `d`, `r`, `rx`, `ry`, `stop-color`, `stop-color currentColor`, `stop-color transparent`, `stop-opacity`, `vector-effect`, `vector-effect non-scaling-stroke`, `vector-effect none`, `x`, `y`: a picture's shapes are not elements a stylesheet reaches: write it on the shape inside the SVG; `marker`, `marker-end`, `marker-end none`, `marker-mid`, `marker-mid none`, `marker-start`, `marker-start none`, `marker none`: a marker is an element of the drawing it ends the lines of: name it with marker-start inside the SVG |
| SVG filters | partly | `color-interpolation-filters`, `color-interpolation-filters auto`, `color-interpolation-filters linearRGB`, `color-interpolation-filters sRGB`: the IDE's own SVG renderer does not read it; `flood-color`, `flood-color currentColor`, `flood-color transparent`, `flood-opacity`, `lighting-color`, `lighting-color currentColor`, `lighting-color transparent`: a picture's shapes are not elements a stylesheet reaches: write it on the shape inside the SVG |
| transform-box | yes | |

## Fonts and text

| Feature | Works | What does not, and why |
| --- | --- | --- |
| @counter-style | yes | |
| @font-face | partly | `font-face OpenType_CBDT_CBLC`, `font-face OpenType_SBIX`: Java draws pictures as letters on some systems only: ship a font whose colors are flat layers (COLR version 0) |
| alignment-baseline | no | every component is a box of its own, so no line holds several texts whose baselines could be matched: use align-items on the panel around them, or vertical-align to raise a text |
| Alt text for generated content | yes | |
| baseline-shift | yes | |
| baseline-source | no | every component is a box of its own, so no line holds several texts whose baselines could be matched: use align-items on the panel around them, or vertical-align to raise a text |
| Color | yes | |
| COLRv0 | yes | |
| COLRv1 | no | Java draws the flat layers of a color font alone: ship one of COLR version 0, or its letters show in the color of the text |
| Column breaks | yes | |
| Content | yes | |
| counter-set | yes | |
| Counters (CSS) | yes | |
| currentColor | yes | |
| Custom ellipses | yes | |
| display: ruby | no | a component's text has no <ruby> inside it to set above the letters: put a small label over the text |
| dominant-baseline | no | every component is a box of its own, so no line holds several texts whose baselines could be matched: use align-items on the panel around them, or vertical-align to raise a text |
| Font metric overrides | yes | |
| Font shorthand | yes | |
| font-display | yes | |
| font-family | yes | |
| font-feature-settings | yes | |
| font-kerning | yes | |
| font-language-override | no | Java shapes text by its letters alone and takes no language for a font: name the forms of the language with font-feature-settings |
| font-optical-sizing | yes | |
| font-palette | yes | |
| font-palette animation | yes | |
| font-size | yes | |
| font-size-adjust | yes | |
| font-stretch | yes | |
| font-style | yes | |
| font-synthesis | yes | |
| font-synthesis-position | yes | |
| font-synthesis-small-caps | yes | |
| font-synthesis-style | yes | |
| font-synthesis-weight | yes | |
| font-variant | yes | |
| font-variant-alternates | yes | |
| font-variant-caps | yes | |
| font-variant-east-asian | yes | |
| font-variant-emoji | yes | |
| font-variant-ligatures | yes | |
| font-variant-numeric | yes | |
| font-variant-position | yes | |
| font-variation-settings | yes | |
| font-weight | yes | |
| font-width | yes | |
| glyph-orientation-vertical | yes | |
| Hanging punctuation | yes | |
| Hyphenate character | yes | |
| Hyphenate limit chars | yes | |
| hyphenate-limit-lines | yes | |
| Hyphenation | partly | `hyphens language_afrikaans`, `hyphens language_albanian`, `hyphens language_amharic`, `hyphens language_armenian`, `hyphens language_assamese`, `hyphens language_basque`, `hyphens language_belarusian`, `hyphens language_bengali`, `hyphens language_bosnian`, `hyphens language_bulgarian`, `hyphens language_catalan`, `hyphens language_croatian`, `hyphens language_cyrillic_mongolian`, `hyphens language_czech`, `hyphens language_danish`, `hyphens language_dutch`, `hyphens language_english`, `hyphens language_esperanto`, `hyphens language_estonian`, `hyphens language_ethiopic_script_mul`, `hyphens language_ethiopic_script_und`, `hyphens language_finnish`, `hyphens language_french`, `hyphens language_galician`, `hyphens language_georgian`, `hyphens language_german_reformed_orthography`, `hyphens language_german_swiss_orthography`, `hyphens language_german_traditional_orthography`, `hyphens language_gujarati`, `hyphens language_hindi`, `hyphens language_hungarian`, `hyphens language_icelandic`, `hyphens language_interlingua`, `hyphens language_irish`, `hyphens language_italian`, `hyphens language_kannada`, `hyphens language_kurmanji`, `hyphens language_latin`, `hyphens language_latvian`, `hyphens language_lithuanian`, `hyphens language_malayalam`, `hyphens language_marathi`, `hyphens language_modern_greek`, `hyphens language_mongolian`, `hyphens language_norwegian_nn`, `hyphens language_norwegian_no`, `hyphens language_old_slavonic`, `hyphens language_oriya`, `hyphens language_polish`, `hyphens language_portuguese`, `hyphens language_punjabi`, `hyphens language_russian`, `hyphens language_slovak`, `hyphens language_slovenian`, `hyphens language_spanish`, `hyphens language_swedish`, `hyphens language_tamil`, `hyphens language_telugu`, `hyphens language_turkish`, `hyphens language_turkmen`, `hyphens language_ukrainian`, `hyphens language_upper_sorbian`, `hyphens language_welsh`: the IDE ships no hyphenation dictionary, so a word breaks only where the text has a soft hyphen (&shy;), as in a browser without the dictionary of a language |
| image-set() | yes | |
| initial-letter | yes | |
| Layout direction override | yes | |
| letter-spacing | yes | |
| line-break | yes | |
| line-height | yes | |
| List style | yes | |
| Math font family | yes | |
| MathML | partly | `font-size math`: it follows the depth of a MathML formula, and no component draws MathML: use a percentage; `math-depth`, `math-shift`, `math-style`: they size and place the parts of a MathML formula, and no component draws MathML: use an SVG picture or a web view |
| overflow-wrap | yes | |
| Page break aliases | no | an IDE prints no pages: for the columns of a panel, write break-before, break-after or break-inside |
| Page breaks | partly | `break-after avoid-page`, `break-after left`, `break-after page`, `break-after paged_context`, `break-after paged_context avoid-page`, `break-after paged_context page`, `break-after paged_context recto`, `break-after recto`, `break-after right`, `break-after verso`, `break-before avoid-page`, `break-before left`, `break-before page`, `break-before paged_context`, `break-before paged_context page`, `break-before paged_context recto`, `break-before recto`, `break-before right`, `break-before verso`, `break-inside avoid-page`, `break-inside paged_context`, `break-inside paged_context avoid-page`: an IDE prints no pages |
| Page setup | no | `page`, `page bottom-center`, `page bottom-left`, `page bottom-left-corner`, `page bottom-right`, `page bottom-right-corner`, `page left-bottom`, `page left-middle`, `page left-top`, `page right-bottom`, `page right-middle`, `page right-top`, `page size`, `page size jis-b4`, `page size jis-b5`, `page top-center`, `page top-left`, `page top-left-corner`, `page top-right`, `page top-right-corner`: an IDE prints no pages; `page`: an IDE prints no pages, so there is no page to name or to keep lines together on |
| page-orientation | no | an IDE prints no pages |
| Quotes | yes | |
| Reversed counter-reset | yes | |
| ruby-align | no | a component's text has no <ruby> inside it to set above the letters: put a small label over the text |
| ruby-overhang | no | a component's text has no <ruby> inside it to set above the letters: put a small label over the text |
| ruby-position | no | a component's text has no <ruby> inside it to set above the letters: put a small label over the text |
| Spelling and grammar text decorations | yes | |
| SVG | partly | `font-face OpenType_SVG`: Java draws pictures as letters on some systems only: ship a font whose colors are flat layers (COLR version 0); `letter-spacing svg_elements`, `word-spacing svg_elements`: it is about text inside an SVG drawing: write it in the SVG file itself, where it works; `text-anchor`, `text-anchor end`, `text-anchor middle`, `text-anchor start`: it places text inside an SVG drawing: write it in the SVG file itself, where it works |
| SVG 1.1 | no | every browser but Safari took them out, and Java reads none: convert the font to WOFF2 or TrueType |
| symbols() | yes | |
| System font | yes | |
| tab-size | yes | |
| Text overflow | yes | |
| Text stroke and fill  (compatibility prefixes) | yes | |
| text-align | yes | |
| text-align-last | yes | |
| text-autospace | yes | |
| text-box | yes | |
| text-combine-upright | yes | |
| text-decoration | yes | |
| text-decoration-inset | yes | |
| text-decoration-line: blink | no | text that blinks was taken out of every browser: animate opacity |
| text-decoration-skip-ink | yes | |
| text-decoration-skip-ink: all | yes | |
| text-emphasis | yes | |
| text-fit | yes | |
| text-indent | yes | |
| text-indent: each-line | yes | |
| text-indent: hanging | yes | |
| text-justify | yes | |
| text-orientation | yes | |
| text-shadow | yes | |
| text-size-adjust | yes | |
| text-spacing-trim | yes | |
| text-transform | yes | |
| text-underline-offset | yes | |
| text-underline-position | yes | |
| text-wrap | yes | |
| text-wrap: balance | yes | |
| text-wrap: pretty | yes | |
| UI fonts | yes | |
| Vertical form controls | yes | |
| vertical-align | partly | `vertical-align alphabetic`, `vertical-align central`, `vertical-align hanging`, `vertical-align ideographic`, `vertical-align mathematical`: no line here holds several texts whose baselines could be matched: use top, middle or bottom, or a length to raise the text |
| white-space | partly | `white-space svg_elements`: it is about text inside an SVG drawing: write it in the SVG file itself, where it works |
| white-space-collapse | yes | |
| white-space-trim | yes | |
| Widows and orphans | no | an IDE prints no pages, so there is no page to name or to keep lines together on |
| word-break | yes | |
| word-break: auto-phrase | no | it needs a dictionary of Japanese phrases, which the IDE does not have: put a zero width space (U+200B) where a line may break |
| word-break: break-word | yes | |
| word-spacing | yes | |
| wrap-inside | no | they keep parts of one paragraph together, and a component's text is a paragraph of its own: use flex-wrap on the panel around it |
| writing-mode | yes | |
| writing-mode SVG 1.1 values | yes | |

## Transitions and animations

| Feature | Works | What does not, and why |
| --- | --- | --- |
| animation-composition | yes | |
| Animations (CSS) | yes | |
| Cross-document view transitions | no | a view transition starts when a page calls document.startViewTransition() or goes to another page, and there is neither here: use `transition`, `@starting-style` and `interpolate-size` |
| cubic-bezier() easing | yes | |
| display animation | yes | |
| Element-scoped view transitions | no | a view transition starts when a page calls document.startViewTransition(), and there is no document to photograph: animate the elements that come and stay with transition, @starting-style and interpolate-size |
| interpolate-size | yes | |
| linear() easing | yes | |
| Motion path | partly | `offset-path url`: there is no document whose <path> url(#...) could name: write the way as path("...") or shape() |
| Scroll-driven animations | yes | |
| Scroll-triggered animations | yes | |
| steps() easing | yes | |
| transition-behavior | yes | |
| Transitions (CSS) | yes | |
| View transitions | no | a view transition starts when a page calls document.startViewTransition(), and there is no document to photograph: animate the elements that come and stay with transition, @starting-style and interpolate-size |
| view-transition-class | no | a view transition starts when a page calls document.startViewTransition(), and there is no document to photograph: animate the elements that come and stay with transition, @starting-style and interpolate-size |
| will-change | yes | |

## Pointer, scrolling and controls

| Feature | Works | What does not, and why |
| --- | --- | --- |
| accent-color | yes | |
| appearance | yes | |
| caret-color | yes | |
| caret-shape | yes | |
| color-adjust | yes | |
| color-scheme | yes | |
| Cursor styles | yes | |
| Customizable <select> | yes | |
| dynamic-range-limit | yes | |
| Forced colors | yes | |
| ime-mode | yes | |
| interactivity | yes | |
| Interest invokers | yes | |
| overscroll-behavior | yes | |
| pointer-events | yes | |
| print-color-adjust | yes | |
| resize (CSS property) | yes | |
| Responsive iframes | yes | |
| Scroll markers | no | a native scroll pane draws no markers of its own, nor a group of them |
| Scroll snap | yes | |
| scroll-axis-lock | yes | |
| scroll-behavior | yes | |
| scroll-initial-target | yes | |
| scroll-snap-type: pair | yes | |
| scroll-target-group | no | it makes a group of links that name a place in the page, and a link here runs your code instead: call scrollTo() of the scroll pane from its onclick |
| scrollbar-color | yes | |
| scrollbar-gutter | yes | |
| scrollbar-width | yes | |
| speak-as | yes | |
| touch-action | yes | |
| user-select | yes | |
| window-drag | yes | |
<!-- prettier-ignore-end -->
