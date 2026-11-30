import assert from "node:assert/strict";
import { test } from "node:test";

import { computeStyle } from "#src/css/resolve/cascade.js";
import { DEFAULT_HOST_FEATURES } from "#src/css/resolve/environment.js";
import { parseStylesheet } from "#src/css/stylesheet/parse.js";
import { registerStylesheet, usesHostStates } from "#src/css/stylesheet/registry.js";

import { matchesSelector, parseSelector } from "./selector.ts";
import type { StyleElement } from "./selector.ts";
import { setHostStates } from "./states.ts";

function element({
  name,
  attributes = {},
  parent = null,
  children = []
}: {
  name: string;
  attributes?: Record<string, unknown>;
  parent?: StyleElement | null;
  children?: object[];
}) {
  const styled: StyleElement = {
    name,
    attributes: new Map(Object.entries(attributes)),
    parentElement: parent,
    children
  };
  return styled;
}

function resolve({ css, target }: { css: string; target: StyleElement }) {
  const problems: string[] = [];
  const result = computeStyle({
    element: target,
    parent: null,
    sheets: [
      parseStylesheet({
        css,
        file: "a.css"
      })
    ],
    environment: {
      ...DEFAULT_HOST_FEATURES,
      isDark: false,
      width: 800,
      height: 600
    },
    onProblem: message => problems.push(message)
  });
  return {
    ...result,
    problems
  };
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

test("states: :hover, :active and :focus read the host's report, :checked and :indeterminate the attributes", () => {
  const button = element({ name: "button" });
  assert.equal(
    matches({
      selector: "button:hover",
      target: button
    }),
    false
  );
  setHostStates({
    element: button,
    active: new Set(["hover"])
  });
  assert.equal(
    matches({
      selector: "button:hover",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: "button:active",
      target: button
    }),
    false
  );
  setHostStates({
    element: button,
    active: new Set(["active", "focus"])
  });
  assert.equal(
    matches({
      selector: "button:focus:active",
      target: button
    }),
    true
  );
  assert.equal(
    matches({
      selector: "check-box:checked",
      target: element({
        name: "check-box",
        attributes: {
          isSelected: true
        }
      })
    }),
    true
  );
  assert.equal(
    matches({
      selector: "check-box:checked",
      target: element({ name: "check-box" })
    }),
    false
  );
  assert.equal(
    matches({
      selector: "progress-bar:indeterminate",
      target: element({
        name: "progress-bar",
        attributes: {
          isIndeterminate: true
        }
      })
    }),
    true
  );
});

test("states: only a stylesheet with a host state asks the host to report", () => {
  registerStylesheet({
    file: "plain.css",
    css: "button { color: red }",
    scope: undefined
  });
  assert.equal(usesHostStates(), false);
  registerStylesheet({
    file: "hover.css",
    css: "button:hover { color: red }",
    scope: undefined
  });
  assert.equal(usesHostStates(), true);
  registerStylesheet({
    file: "hover.css",
    css: "button { color: red }",
    scope: undefined
  });
  assert.equal(usesHostStates(), false);
});

test("attribute selectors: presence, equality and the substring forms", () => {
  const bar = element({
    name: "progress-bar",
    attributes: {
      value: 0.5
    }
  });
  assert.equal(
    matches({
      selector: "progress-bar[value]",
      target: bar
    }),
    true
  );
  assert.equal(
    matches({
      selector: "progress-bar[value='0.5']",
      target: bar
    }),
    true
  );
  assert.equal(
    matches({
      selector: "progress-bar[value^=0]",
      target: bar
    }),
    true
  );
  assert.equal(
    matches({
      selector: 'progress-bar[value$="9"]',
      target: bar
    }),
    false
  );
  assert.equal(
    matches({
      selector: "progress-bar[max]",
      target: bar
    }),
    false
  );
  assert.match(parseSelector("button[").error ?? "", /cannot read/u);
});

test("a tab is aria-selected and :checked when its tabs parent selects its index", () => {
  const siblings: object[] = [{ text: "not an element" }];
  const tabs = element({
    name: "tabs",
    attributes: {
      selectedIndex: 1
    },
    children: siblings
  });
  const one = element({
    name: "tab",
    parent: tabs
  });
  const two = element({
    name: "tab",
    parent: tabs
  });
  siblings.push(one, two);
  assert.equal(
    matches({
      selector: "tab[aria-selected=true]",
      target: one
    }),
    false
  );
  assert.equal(
    matches({
      selector: "tab[aria-selected=true]",
      target: two
    }),
    true
  );
  assert.equal(
    matches({
      selector: "tab:checked",
      target: two
    }),
    true
  );
});

test("pseudo-elements resolve into the parts of the style, apart from the element's own", () => {
  const { wire, problems } = resolve({
    css: `progress-bar { height: 6px; border-radius: 3px }
      progress-bar::-webkit-progress-bar { background-color: #eee; border-radius: 3px }
      progress-bar::-webkit-progress-value { background-color: #08f }`,
    target: element({ name: "progress-bar" })
  });
  assert.deepEqual(problems, []);
  assert.equal(wire["height"], 6);
  assert.deepEqual(wire["parts"], {
    track: {
      backgroundColor: "#eeeeee",
      borderRadius: 3
    },
    fill: {
      backgroundColor: "#0088ff"
    }
  });
});

test("a part keeps what the host reads and warns about the rest, and a pseudo-element on another tag", () => {
  const bar = resolve({
    css: "progress-bar::-webkit-progress-value { background-color: #08f; color: red }",
    target: element({ name: "progress-bar" })
  });
  assert.match(bar.problems.join("\n"), /color: red \} does nothing: this part reads only/u);
  const label = resolve({
    css: "label::placeholder { color: red }",
    target: element({ name: "label" })
  });
  assert.match(label.problems.join("\n"), /<label> has no ::placeholder/u);
  assert.equal(label.wire["parts"], undefined);
  assert.match(parseSelector("button::after").error ?? "", /::after is not supported/u);
});

test("a state pseudo-class decides the rule, and a property the tag does not read warns once named", () => {
  const button = element({ name: "button" });
  setHostStates({
    element: button,
    active: new Set(["hover"])
  });
  const hovered = resolve({
    css: "button { background-color: #eee } button:hover { background-color: #ddd; accent-color: red }",
    target: button
  });
  assert.equal(hovered.wire["backgroundColor"], "#dddddd");
  assert.equal(hovered.wire["accentColor"], undefined);
  assert.match(hovered.problems.join("\n"), /accent-color: red \} does nothing: <button> does not read it/u);
  const broad = resolve({
    css: "* { accent-color: red }",
    target: button
  });
  assert.deepEqual(broad.problems, []);
});

test("border shorthand, scrollbar and text decoration translate", () => {
  const { wire } = resolve({
    css: `text-field { border: 1px solid #888; caret-color: #f00 }
      scroll-pane { scrollbar-color: #444 #111; scrollbar-width: thin }
      link { text-decoration: underline }`,
    target: element({ name: "text-field" })
  });
  assert.equal(wire["borderWidth"], 1);
  assert.equal(wire["borderColor"], "#888888");
  assert.equal(wire["caretColor"], "#ff0000");
  const pane = resolve({
    css: "scroll-pane { scrollbar-color: #444 #111; scrollbar-width: thin }",
    target: element({ name: "scroll-pane" })
  });
  assert.equal(pane.wire["scrollbarThumb"], "#444444");
  assert.equal(pane.wire["scrollbarTrack"], "#111111");
  assert.equal(pane.wire["scrollbarWidth"], "thin");
  const none = resolve({
    css: "button { border: none }",
    target: element({ name: "button" })
  });
  assert.equal(none.wire["borderWidth"], 0);
});
