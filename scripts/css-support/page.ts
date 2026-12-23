import { Area } from "./areas.ts";
import type { AreaName } from "./areas.ts";
import { Status } from "./decide.ts";
import type { Decision } from "./decide.ts";

const TITLES: Readonly<Record<AreaName, string>> = {
  cascade: "Selectors, at-rules and the cascade",
  values: "Values, functions and colors",
  layout: "Layout and sizes",
  placement: "Grids, columns and positions",
  boxes: "Backgrounds, borders, shapes and effects",
  text: "Fonts and text",
  motion: "Transitions and animations",
  interaction: "Pointer, scrolling and controls"
};
const INTRO = `# What of the web's CSS works

Every CSS feature a current browser has, and whether the components of a plugin have it too. The list is the
\`web-features\` package's, each answer is the engine's own, and a feature without one fails the tests: this page is
written by \`bun run gen:css-support\`

A feature that cannot work is a warning that says why, when the plugin is built and when it runs; it never fails a build
`;

function groupsOf(decisions: readonly Decision[]) {
  return [...Map.groupBy(decisions, ({ group }) => group)].toSorted(([before], [after]) => before.localeCompare(after));
}

/** The last parts of the keys that share a reason, so a long list of them reads as one sentence. */
function exceptions(decisions: readonly Decision[]) {
  const byReason = Map.groupBy(decisions, ({ detail }) => detail);
  return [...byReason]
    .map(([reason, features]) => {
      const names = [...new Set(features.map(({ key }) => `\`${key.split(".").slice(2).join(" ")}\``))];
      return `${names.join(", ")}: ${reason}`;
    })
    .join("; ");
}

function rowOf([group, decisions]: readonly [string, readonly Decision[]]) {
  const missing = decisions.filter(({ status }) => status !== Status.WORKS);
  if (missing.length === 0) {
    return `| ${group} | yes | |`;
  }

  const reasons = new Set(missing.map(({ detail }) => detail));
  const [reason = ""] = reasons;
  const isNone = missing.length === decisions.length;
  const note = isNone && reasons.size === 1 ? reason : exceptions(missing);
  return `| ${group} | ${isNone ? "no" : "partly"} | ${note.replaceAll("|", "\\|")} |`;
}

/**
 * The page that lists what works, one table per area, one row per web feature.
 *
 * @example
 *   writeFileSync("docs/css-support.md", supportPage(cssFeatures().map(decide)));
 */
export function supportPage(decisions: readonly Decision[]) {
  const sections = Object.values(Area).map(area => {
    const rows = groupsOf(decisions.filter(decision => decision.area === area)).map(rowOf);
    return [
      `## ${TITLES[area]}`,
      "",
      "| Feature | Works | What does not, and why |",
      "| --- | --- | --- |",
      ...rows
    ].join("\n");
  });
  return `${INTRO}\n<!-- prettier-ignore-start -->\n${sections.join("\n\n")}\n<!-- prettier-ignore-end -->\n`;
}
