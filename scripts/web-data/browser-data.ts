import browserData from "@mdn/browser-compat-data" with { type: "json" };
import type { CompatStatement, Identifier } from "@mdn/browser-compat-data";

// What MDN's browser data says of the names CSS, HTML and JavaScript have: which browser ships each and the page that
// explains it. An exact dev dependency, so nothing here asks the network and a bump brings the next browsers' names.

/** The browsers whose releases count: the others are built on one of their engines. */
const ENGINES = ["chrome", "firefox", "safari"] as const;
const RELEASED_VERSION = /^≤?\d/u;

export type { CompatStatement, Identifier };

/** What browsers do with the names of CSS, by kind: `cssData.properties["display"]["flex"]`. */
export const cssData = {
  atRules: browserData.css["at-rules"] ?? {},
  properties: browserData.css["properties"] ?? {},
  selectors: browserData.css["selectors"] ?? {},
  types: browserData.css["types"] ?? {}
};

/** What browsers do with the names of HTML: an element holds its attributes, among what else it does. */
export const htmlData = {
  elements: browserData.html["elements"] ?? {},
  globalAttributes: browserData.html["global_attributes"] ?? {}
};

/** What browsers do with the interfaces of the web platform and their members and events. */
export const interfaces = browserData.api;

/** What browsers do with the objects of JavaScript, the web platform and WebAssembly, the language's own first. */
export const scriptData = [browserData.javascript["builtins"] ?? {}, interfaces, browserData.webassembly["api"] ?? {}];

/** What `identifier` holds, without the data about itself. */
export function membersOf(identifier: Identifier | undefined) {
  return Object.entries(identifier ?? {}).filter((member): member is [string, Identifier] => member[0] !== "__compat");
}

/** Whether a browser ships the name under its own spelling, with no flag to set. */
export function isReleased(compat: CompatStatement | undefined) {
  return ENGINES.some(engine =>
    [compat?.support[engine] ?? []]
      .flat()
      .some(
        statement =>
          statement.flags === undefined &&
          statement.prefix === undefined &&
          statement.alternative_name === undefined &&
          statement.version_removed === undefined &&
          RELEASED_VERSION.test(String(statement.version_added))
      )
  );
}

/** Whether a browser ships the name and no one is told to stop using it. */
export function isInUse(compat: CompatStatement | undefined) {
  return isReleased(compat) && compat?.status?.deprecated !== true;
}

/** The page of a name: MDN's, else the place in the standard that defines it. */
export function pageOf(compat: CompatStatement | undefined) {
  return compat?.mdn_url ?? [compat?.spec_url ?? []].flat()[0];
}
