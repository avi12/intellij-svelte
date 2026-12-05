// CSS colors as one `0xRRGGBBAA` number, so the host parses no text.

const NAMED: Readonly<Record<string, string>> = {
  transparent: "#00000000",
  black: "#000000",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  white: "#ffffff",
  maroon: "#800000",
  red: "#ff0000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  green: "#008000",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  blue: "#0000ff",
  teal: "#008080",
  aqua: "#00ffff",
  cyan: "#00ffff",
  orange: "#ffa500"
};
const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/u;
const FUNCTION = /^(?<kind>rgb|hsl)a?\((?<body>[^)]*)\)$/u;
const SEPARATOR = /[\s,/]+/u;
const BYTE = 255;
const BYTE_RANGE = 256;
const HEX_RADIX = 16;
const PERCENT = 100;
const SHORT_HEX_LENGTH = 4;
const TURN_DEGREES = 360;
const HUE_SECTORS = 12;
const RED_OFFSET = 0;
const GREEN_OFFSET = 8;
const BLUE_OFFSET = 4;
const SECTOR_DEGREES = 30;
const RAMP_END = 9;
const RAMP_START = 3;

function pack(channels: readonly number[]) {
  return channels.reduce(
    (packed, channel) => packed * BYTE_RANGE + Math.round(Math.min(BYTE, Math.max(0, channel))),
    0
  );
}

function fromHex(text: string) {
  const digits = text.slice(1);
  const isShort = digits.length <= SHORT_HEX_LENGTH;
  const long = isShort ? digits.replaceAll(/./gu, "$&$&") : digits;
  return Number.parseInt(long.padEnd("RRGGBBAA".length, "f"), HEX_RADIX);
}

function share({ part, whole }: { part: string; whole: number }) {
  return part.endsWith("%") ? (Number.parseFloat(part) / PERCENT) * whole : Number(part);
}

function fromHsl([hue = "0", saturation = "0", lightness = "0"]: readonly string[]) {
  const degrees = ((Number.parseFloat(hue) % TURN_DEGREES) + TURN_DEGREES) % TURN_DEGREES;
  const light = Number.parseFloat(lightness) / PERCENT;
  const chroma = (Number.parseFloat(saturation) / PERCENT) * Math.min(light, 1 - light);
  return [RED_OFFSET, GREEN_OFFSET, BLUE_OFFSET].map(offset => {
    const sector = (offset + degrees / SECTOR_DEGREES) % HUE_SECTORS;
    const ramp = Math.max(-1, Math.min(sector - RAMP_START, RAMP_END - sector, 1));
    return (light - chroma * ramp) * BYTE;
  });
}

/**
 * A CSS color (a hex form, `rgb()`, `hsl()` or a basic name) as `0xRRGGBBAA`.
 *
 * @param text - The color as CSS writes it.
 * @returns The number, or `null` for text that is no color, which a context ignores as a browser does.
 * @example
 *   parseColor("rgb(255 0 0 / 50%)");
 */
export function parseColor(text: string) {
  const lower = text.trim().toLowerCase();
  const color = NAMED[lower] ?? lower;
  if (HEX.test(color)) {
    return fromHex(color);
  }

  const { kind, body } = FUNCTION.exec(color)?.groups ?? {};
  const parts = body?.trim().split(SEPARATOR) ?? [];
  const [first, second, third, alpha = "1"] = parts;
  if (first === undefined || second === undefined || third === undefined) {
    return null;
  }

  const channels =
    kind === "hsl"
      ? fromHsl(parts)
      : [first, second, third].map(part =>
          share({
            part,
            whole: BYTE
          })
        );
  const packed = pack([
    ...channels,
    share({
      part: alpha,
      whole: 1
    }) * BYTE
  ]);
  return Number.isNaN(packed) ? null : packed;
}
