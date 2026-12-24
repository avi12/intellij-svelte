import { cssData, membersOf, pageOf } from "#scripts/web-data/browser-data.ts";

import { hasMdnPage, VENDOR_PREFIX } from "./describe.ts";
import { browserProperties, editorProperties, standardProperties } from "./grammar/sources.ts";
import { MDN_CSS } from "./mdn-text.ts";

// The page each property links to. Every address is one a data package or MDN's repository has, never one put together
// from a name: MDN has no page of most names of one browser, and such a link would lead nowhere.

/** MDN's lists of the names of one browser, by prefix: where a name with no page of its own is at least listed. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  "-moz-": `${MDN_CSS}Reference/Mozilla_extensions`,
  "-webkit-": `${MDN_CSS}Reference/Webkit_extensions`
};
const PROPERTIES = `${MDN_CSS}Reference/Properties`;

/** The property a browser had under another name, by that name: border-block-end for -webkit-border-after. */
const renamed = new Map(
  [...browserProperties].flatMap(([property, { __compat: compat }]) =>
    Object.values(compat?.support ?? {})
      .flat()
      .flatMap(statement =>
        statement?.alternative_name === undefined ? [] : [[statement.alternative_name, property] as const]
      )
  )
);

/** What browsers do with a descriptor of an at-rule, which an editor lists among the properties: font-display, inherits. */
function descriptorOf(name: string) {
  return membersOf(cssData.atRules)
    .map(([, rule]) => rule[name]?.__compat)
    .find(compat => compat !== undefined);
}

function mdnPage(property: string) {
  return hasMdnPage(property) ? `${PROPERTIES}/${property}` : browserProperties.get(property)?.__compat?.mdn_url;
}

function specification(property: string) {
  return pageOf(browserProperties.get(property)?.__compat) ?? standardProperties.get(property)?.href;
}

/** The page of a property: its own, the one of the name it has now, or the list its browser's names are on. */
export function propertyPage(property: string) {
  const prefix = VENDOR_PREFIX.exec(property)?.[0] ?? "";
  const current = renamed.get(property) ?? property.slice(prefix.length);
  const descriptor = prefix === "" ? pageOf(descriptorOf(property)) : undefined;
  return (
    editorProperties.get(property)?.references[0]?.url ??
    mdnPage(property) ??
    mdnPage(current) ??
    descriptor ??
    specification(property) ??
    specification(current) ??
    EXTENSIONS[prefix] ??
    PROPERTIES
  );
}
