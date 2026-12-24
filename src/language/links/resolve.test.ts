import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { memberPagesModule } from "#scripts/web-data/gen-member-pages.ts";

import { mdnLabel, resolveDocLink, resolveDocLinks } from "./resolve.ts";

const vendor = {
  url: "https://learn.example/shape",
  label: "InputSystemCursorShape"
};

describe("resolveDocLink", () => {
  it("prefers the exact MDN anchor of a value, labelled by what it points to", () => {
    assert.deepEqual(
      resolveDocLink({
        subject: {
          domain: "css",
          name: "flex",
          parent: "display"
        }
      }),
      {
        url: "https://developer.mozilla.org/docs/Web/CSS/display#flex",
        label: "MDN: display flex"
      }
    );
  });

  it("falls to the WinUI page when MDN has no anchor, then to the MDN property page", () => {
    function subjectOf() {
      return {
        domain: "css",
        name: "move",
        parent: "cursor"
      } as const;
    }
    assert.equal(
      resolveDocLink({
        subject: subjectOf(),
        vendor
      })?.label,
      "InputSystemCursorShape"
    );
    assert.equal(resolveDocLink({ subject: subjectOf() })?.url, "https://developer.mozilla.org/docs/Web/CSS/cursor");
  });

  it("gives a plugin-only property no MDN link", () => {
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "css",
          name: "x",
          parent: "-winui-shadow"
        }
      }),
      undefined
    );
  });

  it("resolves HTML attributes and elements", () => {
    assert.match(
      resolveDocLink({
        subject: {
          domain: "html",
          name: "type",
          parent: "input"
        }
      })?.url ?? "",
      /Elements\/input#type$/u
    );
    assert.match(
      resolveDocLink({
        subject: {
          domain: "html",
          name: "disabled",
          parent: "input"
        }
      })?.url ?? "",
      /Elements\/input$/u
    );
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "html",
          name: "my-tag"
        }
      }),
      undefined
    );
  });

  it("resolves JS and DOM members, and falls back to the interface page", () => {
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "js",
          name: "closest",
          parent: "Element"
        }
      })?.label,
      "MDN: Element.closest"
    );
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "js",
          name: "map",
          parent: "Array"
        }
      })?.label,
      "MDN: Array.map"
    );
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "js",
          name: "unknownThing",
          parent: "Array"
        }
      })?.label,
      "MDN: Array"
    );
    assert.equal(
      resolveDocLink({
        subject: {
          domain: "js",
          name: "x",
          parent: "Nope"
        }
      }),
      undefined
    );
  });
});

describe("resolveDocLinks", () => {
  it("shows the web page and the vendor page together, web first", () => {
    const vendor = {
      url: "https://learn.example/shape",
      label: "WinUI: Shape.SizeAll"
    };
    const links = resolveDocLinks({
      subject: {
        domain: "css",
        name: "move",
        parent: "cursor"
      },
      vendors: [vendor]
    });
    assert.deepEqual(
      links.map(link => link.label),
      ["MDN: cursor", "WinUI: Shape.SizeAll"]
    );
  });

  it("keeps only the vendor page for a plugin-only symbol", () => {
    const vendor = {
      url: "https://learn.example/x",
      label: "X"
    };
    assert.deepEqual(
      resolveDocLinks({
        subject: {
          domain: "css",
          name: "a",
          parent: "-x-y"
        },
        vendors: [vendor]
      }),
      [vendor]
    );
  });
});

function memberUrl({ parent, name }: { parent?: string; name: string }) {
  return resolveDocLinks({
    subject: {
      domain: "js",
      name,
      ...(parent === undefined ? {} : { parent })
    }
  })[0]?.url.replace("https://developer.mozilla.org/docs/Web/", "");
}

describe("the pages of JavaScript and the web platform", () => {
  it("a member of a JavaScript object or a web interface links its own page, a new one too", () => {
    const pages = {
      "Array.findLast": "JavaScript/Reference/Global_Objects/Array/findLast",
      "Array.fromAsync": "JavaScript/Reference/Global_Objects/Array/fromAsync",
      "Map.groupBy": "JavaScript/Reference/Global_Objects/Map/groupBy",
      "Iterator.zip": "JavaScript/Reference/Global_Objects/Iterator/zip",
      "Intl.DateTimeFormat": "JavaScript/Reference/Global_Objects/Intl/DateTimeFormat",
      "Element.setHTML": "API/Element/setHTML",
      "Element.moveBefore": "API/Element/moveBefore",
      "Element.querySelector": "API/Element/querySelector",
      "URL.canParse": "API/URL/canParse_static",
      "CSS.px": "API/CSS/factory_functions_static"
    };
    for (const [member, page] of Object.entries(pages)) {
      const [parent = "", name = ""] = member.split(".");
      assert.equal(
        memberUrl({
          parent,
          name
        }),
        page,
        member
      );
    }
  });

  it("a function has its page, an unknown member its object's, and a name of no object none", () => {
    assert.equal(memberUrl({ name: "structuredClone" }), "API/Window/structuredClone");
    assert.equal(
      memberUrl({
        parent: "Element",
        name: "nonsense"
      }),
      "API/Element"
    );
    assert.equal(
      memberUrl({
        parent: "myThing",
        name: "map"
      }),
      undefined
    );
    assert.equal(memberUrl({ name: "constructor" }), undefined);
  });

  it("the text of a static member's link has no trace of how its address is built", () => {
    assert.equal(mdnLabel("https://developer.mozilla.org/docs/Web/API/URL/canParse_static"), "MDN: URL.canParse");
  });

  it("the pages are what MDN's browser data gives", () => {
    const file = new URL("generated/member-pages.ts", import.meta.url);
    assert.ok(readFileSync(file, "utf8") === memberPagesModule(), "run node scripts/web-data/gen-member-pages.ts");
  });
});
