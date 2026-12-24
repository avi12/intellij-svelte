import { MDN_CSS } from "#scripts/css-keywords/mdn-text.ts";
import { cssData, membersOf, pageOf } from "#scripts/web-data/browser-data.ts";

// The units of CSS numbers. No data package lists them all, so the sentences are here; the units the browser data names
// are checked against them, so one a browser adds is asked for by name.

/** What a number in each unit measures, by the type of value the unit makes. */
const UNITS = {
  length: {
    px: "a pixel of CSS, about 1/96 of an inch",
    cm: "a centimeter",
    mm: "a millimeter",
    Q: "a quarter of a millimeter",
    in: "an inch, 96 pixels",
    pc: "a pica, 1/6 of an inch",
    pt: "a point, 1/72 of an inch",
    em: "the font size of the element",
    rem: "the font size of the root element",
    ex: "the height of a small x in the element's font",
    rex: "the height of a small x in the root element's font",
    cap: "the height of a capital letter in the element's font",
    rcap: "the height of a capital letter in the root element's font",
    ch: "the width of the digit 0 in the element's font",
    rch: "the width of the digit 0 in the root element's font",
    ic: "the width of a Chinese or Japanese character in the element's font",
    ric: "the width of a Chinese or Japanese character in the root element's font",
    lh: "the line height of the element",
    rlh: "the line height of the root element",
    ...viewportUnits({
      prefix: "v",
      box: "viewport"
    }),
    ...viewportUnits({
      prefix: "sv",
      box: "viewport while the browser's bars show"
    }),
    ...viewportUnits({
      prefix: "lv",
      box: "viewport while the browser's bars are hidden"
    }),
    ...viewportUnits({
      prefix: "dv",
      box: "viewport as it is now, with or without the browser's bars"
    }),
    ...viewportUnits({
      prefix: "cq",
      box: "closest size container"
    })
  },
  angle: {
    deg: "a degree, 360 of which make a full circle",
    grad: "a gradian, 400 of which make a full circle",
    rad: "a radian, about 57.3 degrees",
    turn: "a full circle"
  },
  time: {
    s: "a second",
    ms: "a thousandth of a second"
  },
  frequency: {
    Hz: "one time each second",
    kHz: "a thousand times each second"
  },
  resolution: {
    dpi: "a dot per inch",
    dpcm: "a dot per centimeter",
    dppx: "a dot per pixel of CSS",
    x: "a dot per pixel of CSS, the same as dppx"
  },
  flex: {
    fr: "a share of the room left in a grid, next to the shares of the other tracks"
  }
};

function viewportUnits({ prefix, box }: { prefix: string; box: string }) {
  return {
    [`${prefix}w`]: `a hundredth of the width of the ${box}`,
    [`${prefix}h`]: `a hundredth of the height of the ${box}`,
    [`${prefix}i`]: `a hundredth of the inline size of the ${box}`,
    [`${prefix}b`]: `a hundredth of the block size of the ${box}`,
    [`${prefix}min`]: `a hundredth of the smaller side of the ${box}`,
    [`${prefix}max`]: `a hundredth of the larger side of the ${box}`
  };
}

const UNIT_IN_TEXT = /<code>(?<unit>[a-z]+)<\/code>/giu;
const UNIT_KEY = /^[a-z]+$/iu;

/** The units the browser data names: by key, or in the description of a group such as the container query units. */
function unitsInBrowsers() {
  return Object.keys(UNITS).flatMap(type =>
    membersOf(cssData.types[type]).flatMap(([key, { __compat: compat }]) => {
      const inText = [...(compat?.description ?? "").matchAll(UNIT_IN_TEXT)].flatMap(
        ({ groups }) => groups?.["unit"] ?? []
      );
      const isUnit = inText.length === 0 && UNIT_KEY.test(key);
      return isUnit ? [key] : inText;
    })
  );
}

/** Every unit with its sentence and the page of the type it makes. */
export function cssUnits() {
  return Object.entries(UNITS).flatMap(([type, units]) =>
    Object.entries(units).map(([name, amount]) => ({
      name,
      description: `${amount.charAt(0).toUpperCase()}${amount.slice(1)}.`,
      url: pageOf(cssData.types[type]?.__compat) ?? `${MDN_CSS}Reference/Values/${type}`
    }))
  );
}

/** The units a browser has that no sentence here words. */
export function undescribedUnits() {
  const described = new Set(cssUnits().map(({ name }) => name));
  return unitsInBrowsers().filter(name => !described.has(name));
}
