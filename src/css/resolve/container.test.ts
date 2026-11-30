import assert from "node:assert/strict";
import { test } from "node:test";

import { matchesSelector, parseSelector } from "#src/css/selectors/selector.js";
import type { StyleElement } from "#src/css/selectors/selector.js";
import { parseStylesheet } from "#src/css/stylesheet/parse.js";
import { EngineKey, explainDeclaration, WireKey } from "#src/css/values/properties.js";

import { computeStyle } from "./cascade.ts";
import type { ComputedStyle } from "./cascade.ts";
import { DEFAULT_HOST_FEATURES } from "./environment.ts";
import type { MediaEnvironment } from "./environment.ts";
import { parseContainerQuery } from "./media.ts";

const ENVIRONMENT: MediaEnvironment = {
  ...DEFAULT_HOST_FEATURES,
  isDark: false,
  width: 800,
  height: 600
};

interface TestElement extends StyleElement {
  readonly children: StyleElement[];
}

function element({
  name,
  classes = "",
  parent = null,
  style
}: {
  name: string;
  classes?: string;
  parent?: TestElement | null;
  style?: string;
}) {
  const attributes = new Map<string, unknown>([["class", classes]]);
  if (style !== undefined) {
    attributes.set("style", style);
  }

  const created: TestElement = {
    name,
    attributes,
    parentElement: parent,
    children: []
  };
  parent?.children.push(created);
  return created;
}

function resolve({
  css,
  target,
  parent = null,
  id = -1,
  sizes = new Map<
    number,
    {
      width: number;
      height: number;
    }
  >()
}: {
  css: string;
  target: StyleElement;
  parent?: ComputedStyle | null;
  id?: number;
  sizes?: Map<
    number,
    {
      width: number;
      height: number;
    }
  >;
}) {
  const problems: string[] = [];
  const sheet = parseStylesheet({
    css,
    file: "c.css"
  });
  const result = computeStyle({
    element: target,
    parent,
    sheets: [sheet],
    environment: ENVIRONMENT,
    containerId: id,
    containerSize: key => sizes.get(key),
    onProblem: message => problems.push(message)
  });
  return {
    ...result,
    problems,
    sheetProblems: sheet.problems
  };
}

function matches({ selector, target }: { selector: string; target: StyleElement }) {
  const parsed = parseSelector(selector);
  assert.equal(parsed.error, undefined, parsed.error ?? "");
  return matchesSelector({
    selector: parsed.value,
    element: target
  });
}

test("container query: names, width range syntax and block-size are read", () => {
  const named = parseContainerQuery("sidebar (inline-size > 300px)");
  assert.equal(named.error, undefined);
  assert.equal(named.value?.name, "sidebar");
  const size = {
    ...ENVIRONMENT,
    width: 301
  };
  assert.equal(named.value?.test(size), true);
  assert.equal(
    named.value?.test({
      ...size,
      width: 300
    }),
    false
  );
  const plain = parseContainerQuery("(400px <= width <= 700px) and (min-height: 100px)");
  assert.equal(plain.value?.name, null);
  assert.equal(
    plain.value?.test({
      ...size,
      width: 500,
      height: 100
    }),
    true
  );
  assert.equal(
    plain.value?.test({
      ...size,
      width: 800,
      height: 100
    }),
    false
  );
  assert.equal(
    parseContainerQuery("not (block-size < 10px)").value?.test({
      ...size,
      height: 20
    }),
    true
  );
  assert.match(parseContainerQuery("style(--theme: dark)").error ?? "", /style\(\) container query/u);
  assert.match(parseContainerQuery("(width > banana)").error ?? "", /length/u);
});

test("@container: the nearest ancestor container is measured, by name when one is asked", () => {
  const css = `
    .outer { container: shell / size }
    .inner { container-type: inline-size; container-name: card }
    .item { gap: 1px }
    @container (width > 300px) { .item { gap: 2px } }
    @container shell (width > 300px) { .item { padding: 3px } }
    @container card (height > 0px) { .item { margin: 4px } }
  `;
  const outer = element({
    name: "panel",
    classes: "outer"
  });
  const inner = element({
    name: "panel",
    classes: "inner",
    parent: outer
  });
  const item = element({
    name: "label",
    classes: "item",
    parent: inner
  });
  const sizes = new Map([
    [
      1,
      {
        width: 900,
        height: 500
      }
    ],
    [
      2,
      {
        width: 200,
        height: 300
      }
    ]
  ]);
  const outerStyle = resolve({
    css,
    target: outer,
    id: 1,
    sizes
  });
  assert.deepEqual(outerStyle.containers, [
    {
      id: 1,
      names: ["shell"],
      isInlineOnly: false
    }
  ]);
  assert.equal(outerStyle.wire[EngineKey.CONTAINER_TYPE], undefined);
  const innerStyle = resolve({
    css,
    target: inner,
    parent: outerStyle,
    id: 2,
    sizes
  });
  assert.deepEqual(
    innerStyle.containers.map(({ id }) => id),
    [2, 1]
  );
  const itemStyle = resolve({
    css,
    target: item,
    parent: innerStyle,
    sizes
  });
  // The nearest container is the inline-size card, 200px wide: `(width > 300px)` fails; the named shell is 900px.
  assert.equal(itemStyle.wire[WireKey.ROW_GAP], 1);
  assert.equal(itemStyle.wire[WireKey.PADDING_TOP], 3);
  // An inline-size container has no height to ask: `(height > 0px)` matches nothing.
  assert.equal(itemStyle.wire[WireKey.MARGIN_TOP], undefined);
});

test("@container: a container with no size yet matches nothing, and one that grows re-matches", () => {
  const css = ".box { container-type: size } @container (min-width: 100px) { .item { gap: 5px } }";
  const box = element({
    name: "panel",
    classes: "box"
  });
  const item = element({
    name: "label",
    classes: "item",
    parent: box
  });
  const sizes = new Map<
    number,
    {
      width: number;
      height: number;
    }
  >();
  const boxStyle = resolve({
    css,
    target: box,
    id: 7,
    sizes
  });
  assert.equal(
    resolve({
      css,
      target: item,
      parent: boxStyle,
      sizes
    }).wire[WireKey.ROW_GAP],
    undefined
  );
  sizes.set(7, {
    width: 150,
    height: 10
  });
  assert.equal(
    resolve({
      css,
      target: item,
      parent: boxStyle,
      sizes
    }).wire[WireKey.ROW_GAP],
    5
  );
});

test("@container: a condition that cannot be read is skipped with the file named, and nests in a rule", () => {
  const sheet = parseStylesheet({
    css: "@container style(--x: 1) { .a { gap: 1px } } .a { @container (width > 1px) { gap: 2px } }",
    file: "n.css"
  });
  assert.match(sheet.problems.join(), /n\.css: @container style\(--x: 1\) is skipped: a style\(\) container query/u);
  assert.equal(sheet.rules.length, 1);
  assert.equal(sheet.rules[0]?.containers.length, 1);
});

test("container properties: values are checked and warn by property", () => {
  assert.match(
    explainDeclaration({
      property: "container-type",
      value: "layout"
    }) ?? "",
    /supported: normal, size/u
  );
  assert.equal(
    explainDeclaration({
      property: "container",
      value: "side / inline-size"
    }),
    null
  );
  assert.match(
    explainDeclaration({
      property: "container",
      value: "side / flow"
    }) ?? "",
    /<name> \/ <type>/u
  );
  assert.equal(
    explainDeclaration({
      property: "container-name",
      value: "a b"
    }),
    null
  );
});

test(":has(): child and descendant relations, nesting, and what it cannot do", () => {
  const card = element({
    name: "panel",
    classes: "card"
  });
  const row = element({
    name: "panel",
    classes: "row",
    parent: card
  });
  element({
    name: "label",
    classes: "title",
    parent: row
  });
  const empty = element({
    name: "panel",
    classes: "card"
  });
  assert.equal(
    matches({
      selector: ".card:has(.title)",
      target: card
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".card:has(> .title)",
      target: card
    }),
    false
  );
  assert.equal(
    matches({
      selector: ".card:has(> .row > .title)",
      target: card
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".card:has(> .row .title)",
      target: card
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".card:has(.nothing, .title)",
      target: card
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".card:not(:has(.title))",
      target: empty
    }),
    true
  );
  assert.equal(
    matches({
      selector: ".card:has(.title)",
      target: empty
    }),
    false
  );
  assert.match(parseSelector(".a:has(+ .b)").error ?? "", /:has\(\+ \.b\) is not supported/u);
  assert.equal(parseSelector(".a:has(.b)").value?.specificity, 200);
});

test(":has() in a stylesheet styles the ancestor and is flagged for the styler", () => {
  const sheet = parseStylesheet({
    css: ".card:has(.title) { gap: 9px }",
    file: "h.css"
  });
  assert.equal(sheet.hasRelational, true);
  assert.equal(
    parseStylesheet({
      css: ".a { gap: 1px }",
      file: "x.css"
    }).hasRelational,
    false
  );
  const card = element({
    name: "panel",
    classes: "card"
  });
  element({
    name: "label",
    classes: "title",
    parent: card
  });
  assert.equal(
    resolve({
      css: ".card:has(.title) { gap: 9px }",
      target: card
    }).wire[WireKey.ROW_GAP],
    9
  );
});

test("@scope: a root, :scope, a limit, and a root written with the component's scope", () => {
  const css = `
    @scope (.card) to (.limit) {
      .a { gap: 1px }
      :scope > .a { padding: 2px }
      :scope { margin: 3px }
    }
  `;
  const card = element({
    name: "panel",
    classes: "card"
  });
  const inside = element({
    name: "label",
    classes: "a",
    parent: card
  });
  const limit = element({
    name: "panel",
    classes: "limit",
    parent: card
  });
  const below = element({
    name: "label",
    classes: "a",
    parent: limit
  });
  const outside = element({
    name: "label",
    classes: "a"
  });
  assert.equal(
    resolve({
      css,
      target: inside
    }).wire[WireKey.ROW_GAP],
    1
  );
  assert.equal(
    resolve({
      css,
      target: inside
    }).wire[WireKey.PADDING_TOP],
    2
  );
  assert.equal(
    resolve({
      css,
      target: below
    }).wire[WireKey.ROW_GAP],
    undefined
  );
  assert.equal(
    resolve({
      css,
      target: outside
    }).wire[WireKey.ROW_GAP],
    undefined
  );
  assert.equal(
    resolve({
      css,
      target: card
    }).wire[WireKey.MARGIN_TOP],
    3
  );
  const sheet = parseStylesheet({
    css: "@scope (.card) { .a { gap: 1px } } @scope { .a { gap: 2px } } .b { @scope (.c) { gap: 1px } }",
    file: "s.css"
  });
  assert.equal(sheet.rules.length, 1);
  assert.match(sheet.problems.join("\n"), /s\.css: @scope \{? ?is skipped|s\.css: @scope is skipped/u);
  assert.match(sheet.problems.join("\n"), /@scope goes around rules, not inside one/u);
});

test("aspect-ratio sizes the missing side from the one in px, and a box with neither is warned", () => {
  const wide = element({
    name: "panel",
    style: "aspect-ratio: 16 / 9; width: 320px"
  });
  const resolved = resolve({
    css: "",
    target: wide
  });
  assert.equal(resolved.wire[WireKey.HEIGHT], 180);
  assert.equal(resolved.wire[EngineKey.ASPECT_RATIO], undefined);
  const tall = element({
    name: "panel",
    classes: "t"
  });
  assert.equal(
    resolve({
      css: ".t { aspect-ratio: 0.5; height: 100px }",
      target: tall
    }).wire[WireKey.WIDTH],
    50
  );
  const loose = element({
    name: "panel",
    classes: "t"
  });
  const warned = resolve({
    css: ".t { aspect-ratio: 2 }",
    target: loose
  });
  assert.match(warned.problems.join(), /aspect-ratio of 2 and no width or height in px/u);
  assert.match(
    explainDeclaration({
      property: "aspect-ratio",
      value: "wide"
    }) ?? "",
    /is not a ratio/u
  );
  assert.equal(
    explainDeclaration({
      property: "aspect-ratio",
      value: "auto 4 / 3"
    }),
    null
  );
});

test("inset and position are warned with the reason and what to write", () => {
  for (const property of ["inset", "inset-inline", "inset-block-start", "top", "position"]) {
    assert.match(
      explainDeclaration({
        property,
        value: "0"
      }) ?? "",
      /the layout has no positioned elements.*use margin, padding or a flex panel/u
    );
  }
});
