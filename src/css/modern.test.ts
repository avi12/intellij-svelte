import assert from "node:assert/strict";
import { test } from "node:test";

import { computeStyle } from "./resolve/cascade.ts";
import { DEFAULT_HOST_FEATURES } from "./resolve/environment.ts";
import type { MediaEnvironment } from "./resolve/environment.ts";
import { parseMediaQuery } from "./resolve/media.ts";
import type { StyleElement } from "./selectors/selector.ts";
import { stylesheetModule } from "./stylesheet/module.ts";
import { parseStylesheet } from "./stylesheet/parse.ts";
import { withInstancesAsElements, withScopedInstances } from "./stylesheet/scope-markup.ts";
import { scopeClassOf, scopeSelectorList } from "./stylesheet/scope.ts";
import { explainDeclaration } from "./values/properties.ts";
import { evaluateValue } from "./values/value.ts";

const ENVIRONMENT: MediaEnvironment = {
  ...DEFAULT_HOST_FEATURES,
  isDark: false,
  width: 800,
  height: 600
};
const SCOPE = "svelte-abc";

function element({
  name,
  classes = "",
  parent = null
}: {
  name: string;
  classes?: string;
  parent?: StyleElement | null;
}) {
  const styled: StyleElement = {
    name,
    attributes: new Map([["class", classes]]),
    parentElement: parent
  };
  return styled;
}

function wireOf({
  css,
  target,
  scope,
  environment = ENVIRONMENT,
  extra = []
}: {
  css: string;
  target: StyleElement;
  scope?: string;
  environment?: MediaEnvironment;
  extra?: string[];
}) {
  const sheets = [css, ...extra].map((text, index) =>
    parseStylesheet({
      css: text,
      file: `s${index}.css`,
      scope: index === 0 ? scope : undefined
    })
  );
  return computeStyle({
    element: target,
    parent: null,
    sheets,
    environment,
    onProblem() {}
  }).wire;
}

test("scope: a selector asks for the scope class on every compound, and :global escapes it", () => {
  function scoped(text: string) {
    return scopeSelectorList({
      text,
      scope: SCOPE
    });
  }
  assert.equal(scoped(".a"), `.a.${SCOPE}`);
  assert.equal(scoped("panel > .a, button"), `panel.${SCOPE}>.a.${SCOPE}, button.${SCOPE}`);
  assert.equal(scoped(".a :global(.b)"), `.a.${SCOPE} .b`);
  assert.equal(scoped(":global(.b)"), ".b");
  assert.equal(scoped(":global .b .c"), ".b .c");
  assert.equal(scoped(".a:not(.b)"), `.a:not(.b).${SCOPE}`);
  assert.match(scopeClassOf("a/B.svelte"), /^svelte-[\da-z]+$/u);
  assert.notEqual(scopeClassOf("a/B.svelte"), scopeClassOf("a/C.svelte"));
});

test("scope: a scoped rule reaches only elements that carry the scope class; plain css and :global reach all", () => {
  const css = ".title { gap: 4px } :global(.loose) { gap: 6px } :global { .deep { gap: 8px } }";
  const mine = element({
    name: "panel",
    classes: `title loose ${SCOPE}`
  });
  const other = element({
    name: "panel",
    classes: "title"
  });
  assert.deepEqual(
    wireOf({
      css,
      target: mine,
      scope: SCOPE
    }),
    {
      rowGap: 4,
      columnGap: 4
    }
  );
  assert.deepEqual(
    wireOf({
      css,
      target: element({
        name: "panel",
        classes: "loose"
      }),
      scope: SCOPE
    }),
    {
      rowGap: 6,
      columnGap: 6
    }
  );
  assert.deepEqual(
    wireOf({
      css,
      target: other,
      scope: SCOPE
    }),
    {}
  );
  assert.deepEqual(
    wireOf({
      css,
      target: other
    }),
    {
      rowGap: 4,
      columnGap: 4
    }
  );
  assert.deepEqual(
    wireOf({
      css,
      target: element({
        name: "panel",
        classes: "deep"
      }),
      scope: SCOPE
    }),
    {
      rowGap: 8,
      columnGap: 8
    }
  );
  const tag = element({
    name: "button",
    classes: SCOPE
  });
  assert.deepEqual(
    wireOf({
      css: "button { margin: 3px }",
      target: tag,
      scope: SCOPE
    })["marginTop"],
    3
  );
  assert.deepEqual(
    wireOf({
      css: "button { margin: 3px }",
      target: element({ name: "button" }),
      scope: SCOPE
    }),
    {}
  );
});

test("scope: the build adds the class to instances, to a class prop of any shape, and the editor copy uses tags", () => {
  const source = `<Panel class="row"><TextField class={["a", { b: c }]} /><Button /></Panel>\n<style>.row{gap:4px}</style>`;
  const scoped = withScopedInstances({
    source,
    scope: SCOPE
  });
  assert.match(scoped, new RegExp(`<Panel class="row ${SCOPE}">`, "u"));
  assert.match(scoped, new RegExp(`class=\\{\\[\\["a", \\{ b: c \\}\\], "${SCOPE}"\\]\\}`, "u"));
  assert.match(scoped, new RegExp(`<Button class="${SCOPE}" />`, "u"));
  const editor = withInstancesAsElements(source);
  assert.match(editor, /<panel class="row"><text-field class=\{\["a", \{ b: c \}\]\} ?\/><button ?\/><\/panel>/u);
});

test("nesting: & and nested rules become flat rules, nested @media and @layer keep their place", () => {
  const { rules, problems } = parseStylesheet({
    css: `.card { gap: 4px; & .title { gap: 5px } > .row { gap: 6px } &.wide { gap: 7px }
      @media (width < 500px) { gap: 1px } .a, .b { color: red } }`,
    file: "n.css"
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(
    rules.map(rule => rule.selectorText),
    [".card", ".card .title", ".card > .row", ".card.wide", ".card", ".card .a, .card .b"]
  );
  assert.equal(rules[4]?.media.length, 1);
});

test("nesting works with scope", () => {
  const css = ".card { & .title { gap: 5px } :global(.x) { gap: 2px } }";
  const card = element({
    name: "panel",
    classes: `card ${SCOPE}`
  });
  const title = element({
    name: "label",
    classes: `title ${SCOPE}`,
    parent: card
  });
  const x = element({
    name: "label",
    classes: "x",
    parent: card
  });
  assert.deepEqual(
    wireOf({
      css,
      target: title,
      scope: SCOPE
    }),
    {
      rowGap: 5,
      columnGap: 5
    }
  );
  assert.deepEqual(
    wireOf({
      css,
      target: x,
      scope: SCOPE
    }),
    {
      rowGap: 2,
      columnGap: 2
    }
  );
});

test(":is(), :where() and :not() take selector lists; :where has no specificity", () => {
  const target = element({
    name: "panel",
    classes: "a"
  });
  assert.deepEqual(
    wireOf({
      css: ":is(.a, .b) { gap: 1px }",
      target
    }),
    {
      rowGap: 1,
      columnGap: 1
    }
  );
  assert.deepEqual(
    wireOf({
      css: ":not(.a, .b) { gap: 1px }",
      target
    }),
    {}
  );
  assert.deepEqual(
    wireOf({
      css: "panel:not(.x .y) { gap: 2px }",
      target
    }),
    {
      rowGap: 2,
      columnGap: 2
    }
  );
  assert.deepEqual(
    wireOf({
      css: ":where(.a) { gap: 1px } panel { gap: 3px }",
      target
    }),
    {
      rowGap: 3,
      columnGap: 3
    }
  );
});

test("@layer: a later layer beats an earlier one, and unlayered rules beat every layer", () => {
  const target = element({
    name: "panel",
    classes: "a"
  });
  const css = "@layer base, theme; @layer theme { panel { gap: 2px } } @layer base { .a { gap: 1px } }";
  assert.deepEqual(
    wireOf({
      css,
      target
    }),
    {
      rowGap: 2,
      columnGap: 2
    }
  );
  assert.deepEqual(
    wireOf({
      css: `${css} panel { gap: 9px }`,
      target
    }),
    {
      rowGap: 9,
      columnGap: 9
    }
  );
});

test("values: calc, min, max, clamp, light-dark and color-mix", () => {
  function light(value: string) {
    return evaluateValue({
      value,
      isDark: false
    });
  }
  assert.equal(light("calc(10px + 2 * 4px)"), "18px");
  assert.equal(light("calc((12px - 4px) / 2)"), "4px");
  assert.equal(light("min(10px, 4px)"), "4px");
  assert.equal(light("max(10px, calc(2px + 4px))"), "10px");
  assert.equal(light("clamp(4px, 2px, 8px)"), "4px");
  assert.equal(light("calc(50% + 4px)"), "calc(50% + 4px)");
  assert.equal(light("light-dark(#fff, #000)"), "#fff");
  assert.equal(
    evaluateValue({
      value: "light-dark(#fff, #000)",
      isDark: true
    }),
    "#000"
  );
  assert.equal(light("color-mix(in srgb, #000000, #ffffff)"), "#808080");
  assert.equal(light("color-mix(in srgb, #ff0000 75%, #0000ff)"), "#bf0040");
  assert.equal(
    explainDeclaration({
      property: "padding",
      value: "calc(4px * 2)"
    }),
    null
  );
  assert.match(
    explainDeclaration({
      property: "padding",
      value: "calc(4em)"
    }) ?? "",
    /not/u
  );
  const target = element({ name: "panel" });
  assert.deepEqual(
    wireOf({
      css: "panel { color: light-dark(#ffffff, #000000) }",
      target
    }),
    { color: "#ffffff" }
  );
  assert.deepEqual(
    wireOf({
      css: "panel { color: light-dark(#ffffff, #000000) }",
      target,
      environment: {
        ...ENVIRONMENT,
        isDark: true
      }
    }),
    { color: "#000000" }
  );
});

test("logical properties map to the physical sides", () => {
  const target = element({ name: "panel" });
  assert.deepEqual(
    wireOf({
      css: "panel { padding-inline: 2px 6px; margin-block-start: 3px; inline-size: 40px }",
      target
    }),
    {
      paddingLeft: 2,
      paddingRight: 6,
      marginTop: 3,
      width: 40
    }
  );
});

test("media: every feature the IDE answers, range notation, and, or, not", () => {
  function ask({ text, environment = {} }: { text: string; environment?: Partial<MediaEnvironment> }) {
    const query = parseMediaQuery(text);
    assert.equal(query.error, undefined, query.error ?? "");
    return query.value?.({
      ...ENVIRONMENT,
      ...environment
    });
  }
  assert.equal(ask({ text: "(orientation: landscape)" }), true);
  assert.equal(
    ask({
      text: "(orientation: portrait)",
      environment: {
        width: 300
      }
    }),
    true
  );
  assert.equal(ask({ text: "(aspect-ratio > 1)" }), true);
  assert.equal(
    ask({
      text: "(min-resolution: 2dppx)",
      environment: {
        scale: 2
      }
    }),
    true
  );
  assert.equal(ask({ text: "(resolution >= 192dpi)" }), false);
  assert.equal(ask({ text: "(-webkit-device-pixel-ratio: 1)" }), true);
  assert.equal(
    ask({ text: "(hover: hover) and (pointer: fine) and (any-hover: hover) and (any-pointer: fine)" }),
    true
  );
  assert.equal(
    ask({
      text: "(prefers-contrast: more)",
      environment: {
        contrast: "more"
      }
    }),
    true
  );
  assert.equal(ask({ text: "(prefers-reduced-transparency: reduce)" }), false);
  assert.equal(
    ask({
      text: "(forced-colors: active)",
      environment: {
        isForcedColors: true
      }
    }),
    true
  );
  assert.equal(ask({ text: "(color) and (min-color: 8) and (monochrome: 0) and (color-gamut: srgb)" }), true);
  assert.equal(ask({ text: "(scripting: enabled) and (update: fast) and (display-mode: standalone)" }), true);
  assert.equal(ask({ text: "not ((width < 500px) or (height < 500px))" }), true);
  assert.equal(ask({ text: "print" }), false);
  assert.equal(ask({ text: "not print and (width > 100px)" }), true);
  assert.match(parseMediaQuery("(width > 1px) and (height > 1px) or (hover)").error ?? "", /mixes "and" and "or"/u);
  assert.match(parseMediaQuery("(inverted-colors: inverted)").error ?? "", /"inverted-colors" is not supported/u);
});

test("@import and plain css: the module imports what @import names, registers once by file, and warns by selector", () => {
  const shared = stylesheetModule({
    file: "/p/shared.css",
    css: ".a { gap: 2px; opacity: 1 }"
  });
  assert.equal(shared.scope, undefined);
  assert.match(shared.warnings.join("\n"), /shared\.css: \.a \{ opacity: 1 \}/u);
  const component = stylesheetModule({
    file: "/p/C.svelte",
    css: `@import "./shared.css"; @import url("./more.css"); .b { gap: 1px }`,
    isScoped: true
  });
  assert.match(component.code, /^import "\.\/shared\.css";\nimport "\.\/more\.css";\n/u);
  assert.match(component.scope ?? "", /^svelte-/u);
  assert.deepEqual(component.warnings, []);
});

test("unsupported at-rules still name the file", () => {
  const { problems } = parseStylesheet({
    css: "@supports (display: grid) { .a { gap: 1px } }",
    file: "c.css"
  });
  assert.match(problems.join(), /c\.css: @supports is not supported/u);
});

test("registry: a file registers once and a hot update replaces its sheet, shared css included", async () => {
  const { registerStylesheet, stylesheets } = await import("./stylesheet/registry.ts");
  function count() {
    return stylesheets().filter(sheet => sheet.file === "shared.css").length;
  }
  registerStylesheet({
    file: "shared.css",
    css: ".a { gap: 1px }"
  });
  registerStylesheet({
    file: "shared.css",
    css: ".a { gap: 2px }"
  });
  assert.equal(count(), 1);
  const sheet = stylesheets().find(entry => entry.file === "shared.css");
  assert.equal(sheet?.rules[0]?.declarations[0]?.value, "2px");
});
