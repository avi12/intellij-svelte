import { readFileSync } from "node:fs";

import { iconSvg } from "#src/css/previews/drawings/svg.js";
import { keywordDrawing, PROPERTY_PREVIEWS } from "#src/css/previews/drawings/tables.js";
import { twinOf } from "#src/css/previews/drawings/vendor.js";
import { cssValuePreviews } from "#src/css/previews/index.js";

const CATALOG = new URL("../../../../host/src/main/resources/intellij-svelte/css-keywords.json", import.meta.url);
const FOREGROUND = "#000000";
const MDN_HOST = "https://developer.mozilla.org/";

interface Catalog {
  properties: Record<
    string,
    {
      url?: string;
      values?: Record<string, string>;
      anchors?: Record<string, string>;
    }
  >;
}

function pageUrl({
  property,
  keyword,
  entry
}: {
  property: string;
  keyword: string;
  entry: Catalog["properties"][string] | undefined;
}) {
  const base = entry?.url ?? `${MDN_HOST}docs/Web/CSS/${property}`;
  const anchor = entry?.anchors?.[keyword];
  return anchor === undefined || anchor === "" ? base : `${base}#${anchor}`;
}

/** One completion row of a CSS value, with everything the IDE can show for it. */
export interface AuditRow {
  property: string;
  keyword: string;
  /** The row's icon as the completion sends it, or undefined when the row has none. */
  rowSvg: string | undefined;
  /** The picture of the keyword from the one drawing source, as an icon. */
  drawnSvg: string | undefined;
  description: string;
  url: string;
}

async function rowIcons(property: string) {
  const result = await cssValuePreviews({
    text: `a { ${property}: }`,
    path: "a.css",
    offset: `a { ${property}: `.length,
    foreground: FOREGROUND
  });
  if (Array.isArray(result)) {
    return new Map<string, string>();
  }

  return new Map(
    result.items.flatMap(item =>
      item.imageId === undefined || result.images[item.imageId] === undefined
        ? []
        : [[item.label, result.images[item.imageId]?.svg ?? ""] as const]
    )
  );
}

/**
 * Every CSS value row the framework can offer, enumerated from the data (the keyword catalog and the drawing maps),
 * never from a hand-picked list: each keyword of each property of the catalog, and each keyword a drawing map holds.
 *
 * @example
 *   const rows = await auditRows(); // [{ property: "cursor", keyword: "grab", rowSvg, drawnSvg, description, url }]
 * @returns The rows, in catalog order.
 */
export async function auditRows() {
  const { properties }: Catalog = JSON.parse(readFileSync(CATALOG, "utf8"));
  const names = new Set([...Object.keys(properties), ...PROPERTY_PREVIEWS.keys()]);
  const rows: AuditRow[] = [];
  for (const property of names) {
    const icons = await rowIcons(property);
    const entry = properties[property];
    const keywords = new Set([...Object.keys(entry?.values ?? {}), ...(PROPERTY_PREVIEWS.get(property)?.keys() ?? [])]);
    for (const keyword of keywords) {
      const drawing = keywordDrawing({
        property,
        keyword
      });
      rows.push({
        property,
        keyword,
        // The host gives a prefixed row the icon of its unprefixed twin (VendorPrefix.kt)
        rowSvg: icons.get(keyword) ?? icons.get(twinOf(keyword) ?? keyword),
        drawnSvg:
          drawing === undefined
            ? undefined
            : iconSvg({
                drawing,
                foreground: FOREGROUND
              }),
        description: entry?.values?.[keyword] ?? "",
        url: pageUrl({
          property,
          keyword,
          entry
        })
      });
    }
  }
  return rows;
}

/** Filler a page must not carry: text that says nothing about the keyword. */
export const FILLER = /^A (?:keyword )?value of [\w-]+\.?$/u;

/** Whether a URL is a page a reader can follow. */
export function isFollowable(url: string) {
  return url.startsWith(MDN_HOST) || url.startsWith("https://");
}
