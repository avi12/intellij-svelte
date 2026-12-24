import assert from "node:assert/strict";
import { test } from "node:test";

import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { customPropertyPicture } from "#src/css/custom-properties/picture.js";

test("a colour is a swatch over a checkerboard, split only when the two themes differ", () => {
  const split = customPropertyPicture({
    property: "color",
    defined: {
      name: "--accent-fill",
      syntax: "<color>",
      light: "#005fb8",
      dark: "#60cdff"
    }
  });
  assert.match(split ?? "", /url\(#k\)/u);
  assert.equal(split?.match(/fill="rgba/gu)?.length, 2);
  const same = customPropertyPicture({
    property: "color",
    defined: {
      name: "--a",
      syntax: "<color>",
      light: "#fff",
      dark: "#ffffff"
    }
  });
  assert.equal(same?.match(/fill="rgba/gu)?.length, 1);
});

test("a length on a radius is a corner, lengths on a side shorthand a box, anything else nothing", () => {
  const corner = customPropertyPicture({
    property: "border-radius",
    defined: {
      name: "--r",
      syntax: "<length>",
      light: "4px"
    }
  });
  assert.match(corner ?? "", /<path d="M[^"]*A/u);
  const ownName = customPropertyPicture({
    property: "--control-corner-radius",
    defined: {
      name: "--control-corner-radius",
      syntax: "<length>",
      light: "4px"
    }
  });
  assert.match(ownName ?? "", /A/u);
  const box = customPropertyPicture({
    property: "padding",
    defined: {
      name: "--p",
      syntax: "<length>+",
      light: "4px 8px"
    }
  });
  assert.equal(box?.match(/<rect/gu)?.length, 5);
  assert.equal(
    customPropertyPicture({
      property: "width",
      defined: {
        name: "--w",
        syntax: "<length>",
        light: "4px"
      }
    }),
    undefined
  );
});

function pictureOf({ property, ...defined }: { property: string } & Omit<CssCustomProperty, "name">) {
  return (
    customPropertyPicture({
      property,
      defined: {
        name: "--a",
        ...defined
      }
    }) ?? "none"
  );
}

test("a color of any form is a swatch, in each theme's own color", () => {
  for (const [light, paint] of [
    ["hsl(-120 100% 50%)", "rgba(0,0,255,1)"],
    ["hsl(0.5turn 100 50)", "rgba(0,255,255,1)"],
    ["rgb(none 0 0)", "rgba(0,0,0,1)"],
    ["rgb(from red r g b / 50%)", "rgba(255,0,0,0.5)"],
    ["rebeccapurple", "rgba(102,51,153,1)"],
    ["color-mix(in srgb, red, blue)", "rgba(128,0,128,1)"]
  ] as const) {
    for (const syntax of ["<color>", "*", undefined]) {
      assert.ok(
        pictureOf({
          property: "color",
          syntax,
          light
        }).includes(`fill="${paint}"`),
        light
      );
    }
  }
  assert.match(
    pictureOf({
      property: "color",
      syntax: "<color>",
      light: "light-dark(white, black)"
    }),
    /fill="rgba\(255,255,255,1\)".*fill="rgba\(0,0,0,1\)"/u
  );
  for (const [syntax, light] of [
    ["<color>", "var(--other)"],
    ["<color>", "currentcolor"],
    ["<custom-ident>", "red"],
    ["*", "sans-serif"]
  ] as const) {
    assert.equal(
      pictureOf({
        property: "color",
        syntax,
        light
      }),
      "none",
      light
    );
  }
});

test("a length in any unit has its own size in a picture, and one that is not read has no picture", () => {
  function corner(light: string) {
    return pictureOf({
      property: "border-radius",
      syntax: "<length-percentage>",
      light
    });
  }
  assert.equal(corner("0.25rem"), corner("4px"));
  assert.equal(corner("calc(1px * 4)"), corner("4px"));
  assert.equal(corner("1.5rem"), corner("24px"));
  assert.notEqual(corner("1.5rem"), corner("1px"));
  assert.equal(corner("var(--other)"), "none");
  const [one, two] = ["1px 2px", "0.0625rem calc(1px + 1px)"].map(light =>
    pictureOf({
      property: "padding",
      syntax: "<length>+",
      light
    })
  );
  assert.equal(one, two);
});
