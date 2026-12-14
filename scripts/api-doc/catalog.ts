import { CATALOG } from "#src/extensions/catalog.js";
import type { CatalogEntry } from "#src/extensions/catalog.js";

// The table of proven raw points in API.md, written from the catalog the planner is tested against, so the two never drift

const HEADER = ["| Point | Status | Notes |", "| --- | --- | --- |"];

/**
 * The catalog of `src/extensions/catalog.ts` as the Markdown table API.md shows between its `api:catalog` markers.
 *
 * @example
 * const table = renderCatalog();
 * table.startsWith("| Point | Status | Notes |"); // true
 * @param entries - The points to list; the catalog when left out.
 * @returns The table, one row per point in the catalog's order.
 */
export function renderCatalog(entries: readonly CatalogEntry[] = CATALOG) {
  const rows = entries.map(
    ({ point, status, note }) => `| \`${point}\` | ${status} | ${note.replaceAll("|", String.raw`\|`)} |`
  );
  return [...HEADER, ...rows].join("\n");
}
