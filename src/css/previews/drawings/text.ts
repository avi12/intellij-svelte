import type { Drawing } from "#src/css/previews/drawings/svg.js";

const SAMPLE_SIZE = 11;
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
const SIZES = [
  ["xx-small", 5],
  ["x-small", 6.5],
  ["small", 8],
  ["medium", 10],
  ["large", 12],
  ["x-large", 14],
  ["xx-large", 16],
  ["xxx-large", 18]
] as const;
const COMPARED_SMALL = 6;
const COMPARED_BIG = 11;

function sample({
  text = "Aa",
  attributes = "",
  size = SAMPLE_SIZE,
  x = 8,
  y = 12.5
}: {
  text?: string;
  attributes?: string;
  size?: number;
  x?: number;
  y?: number;
}) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-family="sans-serif" text-anchor="middle" fill="currentColor" stroke="none" ${attributes}>${text}</text>`;
}

/** The values of `font-style`. */
export const FONT_STYLES = new Map<string, Drawing>([
  ["normal", sample({})],
  ["italic", sample({ attributes: 'font-style="italic"' })],
  ["oblique", sample({ attributes: 'font-style="oblique"' })]
]);

/** The values of `font-weight`, keywords and the numbers 100 to 900. */
export const FONT_WEIGHTS = new Map<string, Drawing>([
  ["normal", sample({})],
  ["bold", sample({ attributes: 'font-weight="bold"' })],
  ["bolder", sample({ attributes: 'font-weight="900"' })],
  ["lighter", sample({ attributes: 'font-weight="100"' })],
  ...WEIGHTS.map(weight => [String(weight), sample({ attributes: `font-weight="${weight}"` })] as const)
]);

function compared({ size, x = 4.5 }: { size: number; x?: number }) {
  return sample({
    text: "A",
    size,
    x
  });
}

/** The values of `font-size` that are keywords, each at its size. */
export const FONT_SIZES = new Map<string, Drawing>([
  [
    "larger",
    `${compared({ size: COMPARED_SMALL })}${compared({
      size: COMPARED_BIG,
      x: 11.5
    })}`
  ],
  [
    "smaller",
    `${compared({ size: COMPARED_BIG })}${compared({
      size: COMPARED_SMALL,
      x: 11.5
    })}`
  ],
  [
    "math",
    `${sample({
      text: "x",
      size: 10,
      x: 6
    })}${sample({
      text: "2",
      size: 6,
      x: 11.5,
      y: 8
    })}`
  ],
  ...SIZES.map(
    ([keyword, size]) =>
      [
        keyword,
        sample({
          text: "A",
          size
        })
      ] as const
  )
]);

/** The values of `text-transform`. */
export const TEXT_TRANSFORMS = new Map<string, Drawing>([
  ["none", sample({})],
  ["capitalize", sample({})],
  ["uppercase", sample({ text: "AA" })],
  ["lowercase", sample({ text: "aa" })],
  [
    "full-width",
    sample({
      x: 5,
      attributes: 'transform="scale(1.6 1)"'
    })
  ],
  ["full-size-kana", sample({ text: "ア" })],
  [
    "math-auto",
    sample({
      text: "x",
      attributes: 'font-style="italic"'
    })
  ]
]);

/**
 * The generic families of `font-family` and the font the IDE can show for each: a sample is drawn in that font, so a
 * family the IDE has no stand-in for is left out rather than shown in the wrong face.
 */
export const FONT_FAMILIES = new Map<string, string>([
  ["serif", "Serif"],
  ["ui-serif", "Serif"],
  ["sans-serif", "SansSerif"],
  ["ui-sans-serif", "SansSerif"],
  ["system-ui", "Dialog"],
  ["monospace", "Monospaced"],
  ["ui-monospace", "Monospaced"]
]);
