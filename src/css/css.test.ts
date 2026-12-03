import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { computeStyle } from "./resolve/cascade.ts";
import type { ComputedStyle } from "./resolve/cascade.ts";
import { DEFAULT_HOST_FEATURES } from "./resolve/environment.ts";
import type { MediaEnvironment } from "./resolve/environment.ts";
import { parseMediaQuery } from "./resolve/media.ts";
import { matchesSelector, parseSelector } from "./selectors/selector.ts";
import type { StyleElement } from "./selectors/selector.ts";
import { parseStylesheet } from "./stylesheet/parse.ts";
import { describeProperties, explainDeclaration, propertyOf } from "./values/properties.ts";
import { parseColor, parseLength, splitValue } from "./values/value.ts";

const LIGHT: MediaEnvironment = {
  ...DEFAULT_HOST_FEATURES,
  isDark: false,
  width: 800,
  height: 600
};

function element({
  name,
  attributes = {},
  parent = null
}: {
  name: string;
  attributes?: Record<string, unknown>;
  parent?: StyleElement | null;
}) {
  const styled: StyleElement = {
    name,
    attributes: new Map(Object.entries(attributes)),
    parentElement: parent
  };
  return styled;
}

function matches({ selector, target }: { selector: string; target: StyleElement }) {
  const parsed = parseSelector(selector);
  assert.equal(parsed.error, undefined, parsed.error ?? "");
  return parsed.value
    ? matchesSelector({
        selector: parsed.value,
        element: target
      })
    : false;
}

function styleOf({
  css,
  target,
  parent = null,
  environment = LIGHT
}: {
  css: string;
  target: StyleElement;
  parent?: ComputedStyle | null;
  environment?: MediaEnvironment;
}) {
  const problems: string[] = [];
  const result = computeStyle({
    element: target,
    parent,
    sheets: [
      parseStylesheet({
        css,
        file: "a.css"
      })
    ],
    environment,
    onProblem: message => problems.push(message)
  });
  return {
    ...result,
    problems
  };
}

test("values: lengths, colors and spaces outside parentheses", () => {
  assert.equal(parseLength("12px"), 12);
  assert.equal(parseLength("0"), 0);
  assert.equal(parseLength("1em"), null);
  assert.equal(parseColor("#f00"), "#ff0000");
  assert.equal(parseColor("rgb(0, 128, 255)"), "#0080ff");
  assert.equal(parseColor("rgba(255, 0, 0, 0.5)"), "#ff000080");
  assert.equal(parseColor("papayawhip"), null);
  assert.deepEqual(splitValue("1fr repeat(2, 10px) auto"), ["1fr", "repeat(2, 10px)", "auto"]);
});

test("selectors: tag, class, id, descendant, child, :not, :root, :disabled and :global", () => {
  const root = element({
    name: "panel",
    attributes: {
      class: "row wide"
    }
  });
  const button = element({
    name: "button",
    attributes: {
      class: "primary",
      id: "go",
      isEnabled: false
    },
    parent: root
  });
  assert.equal(
    matches({
      selector: ".row",
      target: root
    }),
    true
  );
  assert.equal(
    matches({
      selector: "panel.row.wide",
      target: root
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".row.narrow",
      target: root
    }),
    false
  );
  assert.equal(
    matches({
      selector: ":root",
      target: root
    }),
    true
  );
  assert.equal(
    matches({
      selector: ":root",
      target: button
    }),
    false
  );
  assert.equal(
    matches({
      selector: ".row button",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".row > button",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".row > .primary",
      target: root
    }),
    false
  );
  assert.equal(
    matches({
      selector: "#go:disabled",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: "button:not(.primary)",
      target: button
    }),
    false
  );
  assert.equal(
    matches({
      selector: "button:not(.other)",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: ":global(.row) button",
      target: button
    }),
    true
  );
  assert.match(parseSelector("button:visited").error ?? "", /:visited is not supported/u);
});

test("media queries: scheme, size, reduced motion, lists and what is not supported", () => {
  const dark = parseMediaQuery("(prefers-color-scheme: dark)");
  const narrow = parseMediaQuery("(max-width: 600px)");
  const both = parseMediaQuery(
    "screen and (min-width: 500px) and (max-height: 700px), (prefers-reduced-motion: reduce)"
  );
  assert.ok(dark.value && narrow.value && both.value);
  assert.equal(dark.value(LIGHT), false);
  assert.equal(
    dark.value({
      ...LIGHT,
      isDark: true
    }),
    true
  );
  assert.equal(narrow.value(LIGHT), false);
  assert.equal(
    narrow.value({
      ...LIGHT,
      width: 400
    }),
    true
  );
  assert.equal(both.value(LIGHT), true);
  assert.equal(
    both.value({
      ...LIGHT,
      height: 900
    }),
    false
  );
  assert.equal(
    both.value({
      ...LIGHT,
      height: 900,
      isReducedMotion: true
    }),
    true
  );
  const range = parseMediaQuery("(400px <= width < 900px), (height > 700px)");
  assert.ok(range.value);
  assert.equal(range.value(LIGHT), true);
  assert.equal(
    range.value({
      ...LIGHT,
      width: 900
    }),
    false
  );
  assert.equal(
    range.value({
      ...LIGHT,
      width: 900,
      height: 701
    }),
    true
  );
  assert.match(parseMediaQuery("(width <= 600em)").error ?? "", /compares a length such as 600px/u);
  assert.match(parseMediaQuery("(forced-hover: none)").error ?? "", /"forced-hover" is not supported/u);
});

test("the parser reads rules and media blocks, and names what it skips", () => {
  const { rules, problems } = parseStylesheet({
    css: `/* c */ .a, .b { color: red; gap: 4px !important }
      @media (max-width: 600px) { .a { gap: 0 } }
      @font-face { font-family: x }
      @import "x.css";
      .c { .d { color: blue } }
      .e:visited { color: red }`,
    file: "s.css"
  });
  assert.equal(rules.length, 3);
  assert.deepEqual(
    rules[0]?.declarations.map(({ property, value, isImportant }) => [property, value, isImportant]),
    [
      ["color", "red", false],
      ["gap", "4px", true]
    ]
  );
  assert.equal(rules[1]?.media.length, 1);
  assert.equal(rules[2]?.selectorText, ".c .d");
  assert.equal(problems.length, 3);
  assert.match(problems.join("\n"), /@font-face is not supported/u);
  assert.match(problems.join("\n"), /\.e:visited \{ \.\.\. \} is skipped: :visited is not supported/u);
});

test("the cascade: specificity beats order, order breaks ties, !important and inline win", () => {
  const target = element({
    name: "panel",
    attributes: {
      class: "row"
    }
  });
  assert.deepEqual(
    styleOf({
      css: ".row { gap: 8px } panel { gap: 2px }",
      target
    }).wire,
    {
      rowGap: 8,
      columnGap: 8
    }
  );
  assert.deepEqual(
    styleOf({
      css: "panel { gap: 2px } panel { gap: 3px }",
      target
    }).wire,
    {
      rowGap: 3,
      columnGap: 3
    }
  );
  assert.deepEqual(
    styleOf({
      css: "panel { gap: 2px !important } .row { gap: 8px }",
      target
    }).wire,
    {
      rowGap: 2,
      columnGap: 2
    }
  );
  const inline = element({
    name: "panel",
    attributes: {
      class: "row",
      style: "gap: 1px"
    }
  });
  assert.deepEqual(
    styleOf({
      css: ".row { gap: 8px !important }",
      target: inline
    }).wire,
    {
      rowGap: 8,
      columnGap: 8
    }
  );
  assert.deepEqual(
    styleOf({
      css: ".row { gap: 8px }",
      target: inline
    }).wire,
    {
      rowGap: 1,
      columnGap: 1
    }
  );
});

test("the cascade: media rules follow the environment", () => {
  const target = element({
    name: "panel",
    attributes: {
      class: "row"
    }
  });
  const css =
    ".row { padding: 12px } @media (max-width: 600px) { .row { padding: 4px } } @media (prefers-color-scheme: dark) { .row { color: #fff } }";
  assert.equal(
    styleOf({
      css,
      target
    }).wire["paddingTop"],
    12
  );
  assert.equal(
    styleOf({
      css,
      target,
      environment: {
        ...LIGHT,
        width: 500
      }
    }).wire["paddingTop"],
    4
  );
  assert.equal(
    styleOf({
      css,
      target
    }).wire["color"],
    undefined
  );
  assert.equal(
    styleOf({
      css,
      target,
      environment: {
        ...LIGHT,
        isDark: true
      }
    }).wire["color"],
    "#ffffff"
  );
});

test("the cascade: custom properties inherit and var() takes a fallback", () => {
  const parentElement = element({ name: "panel" });
  const child = element({
    name: "label",
    parent: parentElement
  });
  const parent = styleOf({
    css: "panel { --space: 6px; color: #00f; font-weight: bold } label { padding: var(--space); gap: var(--none, 3px); margin: var(--none) }",
    target: parentElement
  });
  const result = styleOf({
    css: "panel { --space: 6px } label { padding: var(--space); gap: var(--none, 3px); margin: var(--none) }",
    target: child,
    parent
  });
  assert.equal(result.wire["paddingLeft"], 6);
  assert.equal(result.wire["rowGap"], 3);
  assert.equal(result.wire["marginTop"], undefined);
  assert.equal(result.wire["color"], "#0000ff");
  assert.equal(result.wire["fontWeight"], 700);
  assert.equal(result.problems.length, 1);
  assert.match(result.problems[0] ?? "", /margin: var\(--none\) \} uses a custom property that is not set/u);
});

test("translation: layout, sizes, grid, flex shorthand and auto resetting a size", () => {
  const target = element({ name: "panel" });
  function wire(css: string) {
    return styleOf({
      css: `panel { ${css} }`,
      target
    }).wire;
  }
  assert.deepEqual(wire("display: flex; flex-direction: column; align-items: flex-start; justify-content: center"), {
    display: "flex",
    flexDirection: "column",
    alignItems: "start",
    justifyContent: "center"
  });
  assert.deepEqual(wire("grid-template-columns: 1fr repeat(2, 2fr) auto"), {
    gridColumns: ["1fr", "2fr", "2fr", "auto"]
  });
  assert.deepEqual(wire("flex: 1 1 0"), { flexGrow: 1 });
  assert.deepEqual(wire("flex: none"), { flexGrow: 0 });
  assert.deepEqual(wire("padding: 1px 2px"), {
    paddingTop: 1,
    paddingRight: 2,
    paddingBottom: 1,
    paddingLeft: 2
  });
  assert.deepEqual(wire("width: 100px; min-height: 20px; max-width: 300px"), {
    width: 100,
    minHeight: 20,
    maxWidth: 300
  });
  assert.deepEqual(wire("width: 100px; width: auto"), {});
  assert.deepEqual(wire("font-family: 'Fira Code', monospace; font-style: italic"), {
    fontFamily: "Fira Code",
    fontStyle: "italic"
  });
  assert.deepEqual(wire("font-family: monospace"), { fontFamily: "Monospaced" });
});

test("declarations the host cannot use are explained, by property and by value", () => {
  assert.match(
    explainDeclaration({
      property: "opacity",
      value: ".5"
    }) ?? "",
    /"opacity" is not supported \(the README lists/u
  );
  assert.match(
    explainDeclaration({
      property: "display",
      value: "inline"
    }) ?? "",
    /"inline" is not supported \(supported: block, flex, grid, none\)/u
  );
  assert.match(
    explainDeclaration({
      property: "gap",
      value: "1rem"
    }) ?? "",
    /not one or two lengths in px/u
  );
  assert.equal(
    explainDeclaration({
      property: "gap",
      value: "var(--g)"
    }),
    null
  );
  assert.equal(
    explainDeclaration({
      property: "--anything",
      value: "1rem"
    }),
    null
  );
  assert.equal(
    explainDeclaration({
      property: "padding",
      value: "4px"
    }),
    null
  );
});

test("an inline declaration that does nothing is reported by the cascade", () => {
  const target = element({
    name: "panel",
    attributes: {
      style: "opacity: .5; gap: 4px"
    }
  });
  const { wire, problems } = styleOf({
    css: "",
    target
  });
  assert.deepEqual(wire, {
    rowGap: 4,
    columnGap: 4
  });
  assert.match(
    problems.join(),
    /style="opacity: \.5; gap: 4px" \{ opacity: \.5 \} the property "opacity" is not supported/u
  );
});

test("the README lists exactly the properties the registry supports", () => {
  const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const table = /<!-- css-properties:start -->\n([\s\S]*?)\n<!-- css-properties:end -->/u.exec(readme)?.[1];
  assert.equal(table, describeProperties());
});

test("cursor sends its keyword, inherit keeps the inherited one, and a bad value is explained", () => {
  const cursor = propertyOf("cursor");
  assert.deepEqual(cursor?.translate("pointer").value, { cursor: "pointer" });
  assert.deepEqual(cursor?.translate("Not-Allowed").value, { cursor: "not-allowed" });
  assert.deepEqual(cursor?.translate("auto").value, { cursor: "auto" });
  assert.deepEqual(cursor?.translate("inherit").value, {});
  assert.equal(cursor?.isInherited, true);
  const good = explainDeclaration({
    property: "cursor",
    value: "pointer"
  });
  const bad = explainDeclaration({
    property: "cursor",
    value: "hand"
  });
  assert.equal(good, null);
  assert.match(bad ?? "", /"hand" is not supported/u);
});
