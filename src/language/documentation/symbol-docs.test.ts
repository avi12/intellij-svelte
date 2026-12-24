import assert from "node:assert/strict";
import { test } from "node:test";

import { symbolAt, SymbolKind } from "./locate.ts";
import { defineSymbolDocs } from "./symbol-docs.ts";

const COMPONENT = [
  "<script>",
  "  import { Icon } from 'x';",
  "  const glyph = FluentGlyph.Home;",
  "  const box = themed({ elevation: 4 });",
  "  const mode = 'dark';",
  "</script>",
  "",
  '<Button appearance="accent" onclick={() => open(FluentGlyph.Home)} bind:value>',
  "  {#snippet header()}x{/snippet}",
  "</Button>",
  "",
  "<style>",
  "  .a {",
  "    -x-based-on: BodyTextBlockStyle;",
  "    color: var(--accent-color);",
  "    --mine: 1px;",
  "  }",
  "  .a:hover { -x-shadow: theme; }",
  "</style>",
  ""
].join("\n");

function positionOf({ needle, shift = 1 }: { needle: string; shift?: number }) {
  return COMPONENT.indexOf(needle) + shift;
}

const docs = defineSymbolDocs({
  symbols: [
    {
      kind: SymbolKind.CSS_PROPERTY,
      name: "-x-based-on",
      syntax: "<resource-key>",
      description: "The style this rule is based on.",
      example: "-x-based-on: BodyTextBlockStyle;"
    },
    {
      kind: SymbolKind.CSS_PROPERTY,
      name: "-x-shadow",
      description: "How the shadow is drawn.",
      values: [
        {
          name: "theme",
          description: "A ThemeShadow."
        },
        { name: "composition" }
      ]
    },
    {
      kind: SymbolKind.CSS_CUSTOM_PROPERTY,
      name: "--accent-color",
      description: "The accent."
    },
    {
      kind: SymbolKind.MARKUP_TAG,
      name: "Button",
      description: "A button."
    },
    {
      kind: SymbolKind.MARKUP_ATTRIBUTE,
      name: "appearance",
      parent: "Button",
      description: "How it looks.",
      values: [
        {
          name: "accent",
          description: "The accent fill."
        }
      ]
    },
    {
      kind: SymbolKind.MARKUP_DIRECTIVE,
      name: "bind:value",
      description: "Two-way value."
    },
    {
      kind: SymbolKind.MARKUP_SNIPPET,
      name: "header",
      description: "The header slot."
    },
    {
      kind: SymbolKind.SCRIPT_MEMBER,
      name: "Home",
      parent: "FluentGlyph",
      description: "A house icon."
    },
    {
      kind: SymbolKind.SCRIPT_PROPERTY,
      name: "elevation",
      parent: "themed",
      description: "The depth in px."
    },
    {
      kind: SymbolKind.SCRIPT_STRING,
      name: "dark",
      description: "The dark theme."
    }
  ],
  resolvers: [
    context => {
      const isStyle =
        context.kind === SymbolKind.CSS_VALUE && context.parent === "-x-based-on" && context.name.endsWith("Style");
      return isStyle
        ? {
            kind: context.kind,
            name: context.name,
            description: "A WinUI style.",
            expands: "its setters"
          }
        : undefined;
    }
  ]
});

function hoverAt(needle: string) {
  return docs.hover({
    text: COMPONENT,
    path: "Card.svelte",
    offset: positionOf({ needle })
  });
}

test("symbolAt tells the kind and the owner of each place in a component", () => {
  function kindAt(needle: string) {
    return symbolAt({
      text: COMPONENT,
      path: "Card.svelte",
      offset: positionOf({ needle })
    });
  }

  assert.deepEqual(
    [
      kindAt("-x-based-on")?.kind,
      kindAt("BodyTextBlockStyle")?.kind,
      kindAt("--accent-color")?.kind,
      kindAt("--mine")?.kind,
      kindAt("<Button")?.kind,
      kindAt("appearance")?.kind,
      kindAt('accent"')?.kind,
      kindAt("bind:value")?.kind,
      kindAt("header()")?.kind,
      kindAt("Home;")?.kind,
      kindAt("elevation:")?.kind,
      kindAt("dark")?.kind
    ],
    [
      SymbolKind.CSS_PROPERTY,
      SymbolKind.CSS_VALUE,
      SymbolKind.CSS_CUSTOM_PROPERTY,
      SymbolKind.CSS_CUSTOM_PROPERTY,
      SymbolKind.MARKUP_TAG,
      SymbolKind.MARKUP_ATTRIBUTE,
      SymbolKind.MARKUP_ATTRIBUTE_VALUE,
      SymbolKind.MARKUP_DIRECTIVE,
      SymbolKind.MARKUP_SNIPPET,
      SymbolKind.SCRIPT_MEMBER,
      SymbolKind.SCRIPT_PROPERTY,
      SymbolKind.SCRIPT_STRING
    ]
  );
  assert.equal(
    symbolAt({
      text: COMPONENT,
      path: "Card.svelte",
      offset: positionOf({ needle: ".a:hover" })
    }),
    null
  );
});

test("a CSS property shows its syntax, description and example", () => {
  const hover = hoverAt("-x-based-on");
  assert.equal(COMPONENT.slice(hover?.start, hover?.end), "-x-based-on");
  assert.match(hover?.html ?? "", /-x-based-on: &lt;resource-key&gt;.*The style this rule is based on.*Example/su);
});

test("a CSS value shows what it expands to, then its property", () => {
  const html = hoverAt("BodyTextBlockStyle")?.html ?? "";
  assert.match(html, /A WinUI style\..*its setters.*<hr>.*-x-based-on/su);
});

test("a listed value of a property gets its own description", () => {
  assert.match(hoverAt("theme;")?.html ?? "", /-x-shadow: theme<\/b><p>A ThemeShadow\./u);
});

test("custom properties, tags, attributes, values, directives and snippets are documented", () => {
  assert.match(hoverAt("--accent-color")?.html ?? "", /The accent\./u);
  assert.match(hoverAt("<Button")?.html ?? "", /A button\./u);
  assert.match(hoverAt("appearance")?.html ?? "", /How it looks\./u);
  assert.match(hoverAt('accent"')?.html ?? "", /The accent fill\..*How it looks\./su);
  assert.match(hoverAt("bind:value")?.html ?? "", /Two-way value\./u);
  assert.match(hoverAt("header()")?.html ?? "", /The header slot\./u);
});

test("script members, option keys and strings are documented, inside markup expressions too", () => {
  assert.match(hoverAt("Home;")?.html ?? "", /A house icon\./u);
  assert.match(hoverAt("Home)")?.html ?? "", /A house icon\./u);
  assert.match(hoverAt("elevation:")?.html ?? "", /The depth in px\./u);
  assert.match(hoverAt("dark")?.html ?? "", /The dark theme\./u);
});

test("a symbol with no documentation, and one the plugin does not own, show nothing", () => {
  assert.equal(hoverAt("import"), null);
  assert.equal(hoverAt("color:"), null);
});

test("a completion row gets the same html as the hover", () => {
  const html = docs.htmlFor({
    kind: SymbolKind.CSS_PROPERTY,
    name: "-x-based-on"
  });
  assert.equal(html, hoverAt("-x-based-on")?.html);
  assert.equal(
    docs.htmlFor({
      kind: SymbolKind.CSS_PROPERTY,
      name: "nope"
    }),
    undefined
  );
  assert.equal(docs.list({ kind: SymbolKind.CSS_PROPERTY }).length, 2);
});

test("a stylesheet and a script file are read as one language", () => {
  const css = "a {\n  -x-shadow: theme;\n}\n";
  assert.match(
    docs.hover({
      text: css,
      path: "a.css",
      offset: 8
    })?.html ?? "",
    /How the shadow is drawn/u
  );
  const script = "const glyph = FluentGlyph.Home;";
  assert.match(
    docs.hover({
      text: script,
      path: "a.ts",
      offset: 27
    })?.html ?? "",
    /house icon/u
  );
});

test("a link row closes the popup with the label given, or Documentation", () => {
  const docs = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "cursor",
        description: "The pointer.",
        url: "https://developer.mozilla.org/docs/Web/CSS/cursor",
        label: "MDN Reference",
        values: [
          {
            name: "move",
            description: "Moves."
          }
        ]
      },
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-y",
        description: "Does y.",
        url: "https://example.com/a?b=1&c=2"
      },
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-z",
        description: "No link."
      }
    ]
  });
  function html(name: string) {
    return (
      docs.htmlFor({
        kind: SymbolKind.CSS_PROPERTY,
        name
      }) ?? ""
    );
  }
  assert.match(
    html("cursor"),
    /<a href="https:\/\/developer\.mozilla\.org\/docs\/Web\/CSS\/cursor">MDN Reference<\/a><\/p>$/u
  );
  assert.match(html("-x-y"), /href="https:\/\/example\.com\/a\?b=1&amp;c=2">Documentation<\/a>/u);
  assert.doesNotMatch(html("-x-z"), /<a /u);
  const hover = docs.hover({
    text: "a { cursor: move; }",
    path: "a.css",
    offset: 13
  });
  assert.match(hover?.html ?? "", /MDN Reference/u);
});

test("a value that carries its own link shows it in its own popup", () => {
  const docs = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "cursor",
        description: "The pointer.",
        values: [
          {
            name: "move",
            url: "https://example.com/move",
            label: "Move"
          }
        ]
      }
    ]
  });
  const hover = docs.hover({
    text: "a { cursor: move; }",
    path: "a.css",
    offset: 13
  });
  assert.match(hover?.html ?? "", /href="https:\/\/example\.com\/move">Move<\/a>/u);
});

test("a value and its property that share one link show it once", () => {
  const shared = "https://example.test/page";
  const linked = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-based-on",
        description: "Based on.",
        url: shared,
        label: "Docs"
      }
    ],
    resolvers: [
      ({ kind, name }) =>
        kind === SymbolKind.CSS_VALUE
          ? {
              kind,
              name,
              description: "A style.",
              url: shared,
              label: "Docs"
            }
          : undefined
    ]
  });
  const text = "a {\n  -x-based-on: KeyStyle;\n}\n";
  const html =
    linked.hover({
      text,
      path: "a.css",
      offset: text.indexOf("KeyStyle") + 1
    })?.html ?? "";
  assert.equal(html.split(shared).length - 1, 1);
  assert.match(html, /<hr>.*-x-based-on/su);
});

test("the links of a value and its property close the popup in one row, the value's first", () => {
  const docs = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-based-on",
        description: "Based on.",
        url: "https://example.test/prop",
        label: "Prop"
      }
    ],
    resolvers: [
      ({ kind, name }) =>
        kind === SymbolKind.CSS_VALUE
          ? {
              kind,
              name,
              description: "A style.",
              url: "https://example.test/value",
              label: "Value"
            }
          : undefined
    ]
  });
  const text = "a {\n  -x-based-on: KeyStyle;\n}\n";
  const html =
    docs.hover({
      text,
      path: "a.css",
      offset: text.indexOf("KeyStyle") + 1
    })?.html ?? "";
  assert.match(
    html,
    /<p><a href="https:\/\/example\.test\/value">Value<\/a> \| <a href="https:\/\/example\.test\/prop">Prop<\/a><\/p>$/u
  );
  assert.equal(html.split("<a ").length, 3);
});

test("a doc's links array shows beside its url in one row, once each", () => {
  const docs = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-y",
        description: "Y.",
        url: "https://example.test/a",
        label: "A",
        links: [
          {
            url: "https://example.test/b",
            label: "B"
          },
          {
            url: "https://example.test/a",
            label: "A"
          }
        ]
      }
    ]
  });
  const html =
    docs.htmlFor({
      kind: SymbolKind.CSS_PROPERTY,
      name: "-x-y"
    }) ?? "";
  assert.match(
    html,
    /<p><a href="https:\/\/example\.test\/a">A<\/a> \| <a href="https:\/\/example\.test\/b">B<\/a><\/p>$/u
  );
});

test("a picture is drawn as an image above the text, which stays in the description", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" stroke="currentColor"><path d="M0 0h8"/></svg>';
  const docs = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-y",
        description: "Y.",
        picture: svg,
        values: [
          {
            name: "a",
            description: "A.",
            picture: svg
          }
        ]
      }
    ]
  });
  const html =
    docs.htmlFor({
      kind: SymbolKind.CSS_PROPERTY,
      name: "-x-y"
    }) ?? "";
  const encoded = Buffer.from(svg).toString("base64");
  assert.ok(html.startsWith(`<img src="data:image/svg+xml;base64,${encoded}"><b>`));
  assert.match(html, /<p>Y\.<\/p>/u);
});

test("a function or a number in a declaration is documented as a value of the property, and an at-rule by its name", () => {
  const own = defineSymbolDocs({
    symbols: [
      {
        kind: SymbolKind.CSS_PROPERTY,
        name: "-x-fill",
        description: "The fill.",
        values: [
          {
            name: "acrylic",
            description: "A blurred fill."
          }
        ]
      },
      {
        kind: SymbolKind.CSS_VALUE,
        parent: "-x-fill",
        name: "mica",
        description: "The wallpaper's color."
      },
      {
        kind: SymbolKind.CSS_AT_RULE,
        name: "@tokens",
        description: "Holds the theme's values."
      }
    ]
  });

  function htmlAt({ css, needle }: { css: string; needle: string }) {
    return (
      own.hover({
        text: css,
        path: "a.css",
        offset: css.indexOf(needle) + 1
      })?.html ?? ""
    );
  }

  assert.match(
    htmlAt({
      css: "a { -x-fill: acrylic(0.5) }",
      needle: "acrylic"
    }),
    /A blurred fill\..*The fill\./su
  );
  assert.match(
    htmlAt({
      css: "a { -x-fill: mica(dark) }",
      needle: "mica"
    }),
    /The wallpaper's color\..*The fill\./su
  );
  assert.match(
    htmlAt({
      css: "a { -x-fill: 12px }",
      needle: "12px"
    }),
    /The fill\./u
  );
  assert.match(
    htmlAt({
      css: "@tokens { a { color: red } }",
      needle: "@tokens"
    }),
    /Holds the theme's values\./u
  );
});
