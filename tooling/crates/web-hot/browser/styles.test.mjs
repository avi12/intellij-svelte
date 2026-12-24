// The order of a page's styles, over a pretend head: that of the modules in a build.
import assert from "node:assert/strict";
import test from "node:test";

const FOLLOWING = 4;
const PRECEDING = 2;
const shown = [];

function createElement() {
  const element = {
    dataset: {},
    textContent: "",
    get isConnected() {
      return shown.includes(element);
    },
    remove() {
      const index = shown.indexOf(element);
      if (index !== -1) {
        shown.splice(index, 1);
      }
    },
    after(other) {
      other.remove();
      shown.splice(shown.indexOf(element) + 1, 0, other);
    },
    compareDocumentPosition: other => (shown.indexOf(other) > shown.indexOf(element) ? FOLLOWING : PRECEDING)
  };
  return element;
}

globalThis.Node = { DOCUMENT_POSITION_FOLLOWING: FOLLOWING };
globalThis.document = {
  createElement,
  head: {
    append(element) {
      element.remove();
      shown.push(element);
    }
  }
};
const { arrangeStyles, putStyle } = await import("./styles.js");

function order() {
  return shown.map(element => element.dataset.webHot).join(" ");
}

function arrange(modules) {
  arrangeStyles({
    entry: "main",
    importsOf: id => modules[id] ?? [],
    loadsOf: id => modules[`later ${id}`] ?? []
  });
}

test("a style is in the page at once, and stands after those of what its module imports", () => {
  for (const id of ["app.css", "child", "app", "lazy"]) {
    putStyle({
      id,
      css: id
    });
  }
  arrange({
    main: ["app.css", "app"],
    app: ["child"],
    "later app": ["lazy"]
  });
  assert.equal(order(), "app.css child app lazy");
  arrange({
    main: ["app", "app.css"],
    app: ["child"],
    "later app": ["lazy"]
  });
  assert.equal(order(), "child app app.css lazy");
});

test("the style of a module nothing imports now leaves, and comes back with its import", () => {
  arrange({
    main: ["app"],
    app: ["child"]
  });
  assert.equal(order(), "child app");
  arrange({
    main: ["app.css", "app"],
    app: ["child"]
  });
  assert.equal(order(), "app.css child app");
});

test("what a failed run put in the page is taken back", () => {
  const changed = putStyle({
    id: "app",
    css: "new"
  });
  const added = putStyle({
    id: "added",
    css: "new"
  });
  assert.equal(order(), "app.css child app added");
  added();
  changed();
  assert.equal(order(), "app.css child app");
  assert.equal(shown.at(-1).textContent, "app");
});
