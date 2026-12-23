import { cssProperties } from "#src/css/catalog.js";

const START = "<!-- css-properties:start -->\n";
const END = "\n<!-- css-properties:end -->";

/**
 * The styling guide with its table of properties as the engine has them; properties that accept and do the same (the
 * four sides of a padding) share a row.
 *
 * @throws {Error} When the guide has no place for the table, naming the marks.
 * @example
 *   writeFileSync(GUIDE, withPropertyTable(readFileSync(GUIDE, "utf8")));
 */
export function withPropertyTable(guide: string) {
  const start = guide.indexOf(START);
  const end = guide.indexOf(END);
  const hasPlace = start !== -1 && end > start;
  if (!hasPlace) {
    throw new Error(`the styling guide has no place for its table, between ${START.trim()} and ${END.trim()}`);
  }

  const rows = Map.groupBy(cssProperties(), ({ accepts, effect }) => `${accepts} | ${effect}`);
  const lines = [...rows].map(
    ([row, properties]) => `| ${properties.map(({ name }) => `\`${name}\``).join(", ")} | ${row} |`
  );
  const table = ["| Property | Value | Effect |", "| --- | --- | --- |", ...lines].join("\n");
  return `${guide.slice(0, start)}${START}${table}${guide.slice(end)}`;
}
