import assert from "node:assert/strict";
import test from "node:test";

import { auditRows, FILLER, isFollowable } from "#src/css/previews/audit/rows.js";
import { POSITION_AREA_SYNONYMS } from "#src/css/previews/drawings/boxes/position-area.js";
import { COUNTER_SYNONYMS } from "#src/css/previews/drawings/counters.js";
import { CURSORS } from "#src/css/previews/drawings/cursors.js";
import { withoutVendorPrefix } from "#src/css/previews/drawings/vendor.js";

const rows = await auditRows();

// Keywords that mean the same thing for a property, so one drawing may stand for all of them. A drawing shared by
// keywords that are not in one set fails: different meanings must look different.
const SAME_MEANING: readonly ReadonlySet<string>[] = [
  ["auto", "default"],
  ["normal", "stretch", "start", "self-start", "flex-start", "flow-start", "left"],
  ["first", "baseline"],
  ["end", "self-end", "flex-end", "flow-end", "right"],
  ["left", "inline-start"],
  ["right", "inline-end"],
  ["start", "left"],
  ["end", "right"],
  ["flex", "flexbox", "box"],
  ["inline-flex", "inline-flexbox", "inline-box"],
  ["bolder", "900"],
  ["lighter", "100"],
  ["normal", "400"],
  ["bold", "700"],
  ["lower-alpha", "lower-latin"],
  ["upper-alpha", "upper-latin"],
  ["break-word", "anywhere", "break-all"],
  ["hidden", "clip", "hidden-unscrollable"],
  ["left", "x-start"],
  ["right", "x-end"],
  ["top", "y-start"],
  ["bottom", "y-end"],
  // `white-space` takes the words of its longhands too, each beside the initial value of the other
  ["normal", "collapse", "wrap"],
  ["pre-wrap", "preserve"],
  ["pre-line", "preserve-breaks"],
  ...COUNTER_SYNONYMS,
  ...POSITION_AREA_SYNONYMS
].map(words => new Set(words));

test("every row's icon is the drawing of its keyword from the one source", () => {
  const differing = rows.filter(row => row.rowSvg !== undefined && row.rowSvg !== row.drawnSvg);
  assert.deepEqual(
    differing.map(row => `${row.property}: ${row.keyword}`),
    []
  );
});

test("every drawn keyword has a row icon, a prefixed one by its twin", () => {
  const missing = rows.filter(row => row.drawnSvg !== undefined && row.rowSvg === undefined);
  assert.deepEqual(
    missing.map(row => `${row.property}: ${row.keyword}`),
    []
  );
});

test("the cursors that were mixed up stay apart", () => {
  const [pointer, grab, grabbing] = ["pointer", "grab", "grabbing"].map(keyword => CURSORS.get(keyword));
  assert.ok(pointer !== undefined && grab !== undefined && grabbing !== undefined);
  assert.equal(new Set([pointer, grab, grabbing]).size, 3);
  for (const prefix of ["", "-webkit-", "-moz-"]) {
    const row = rows.find(({ property, keyword }) => property === "cursor" && keyword === `${prefix}grabbing`);
    assert.ok(row?.rowSvg !== undefined && row.rowSvg.includes(grabbing), `${prefix}grabbing`);
    assert.ok(!row.rowSvg.includes(pointer));
  }
});

test("a XUL display never borrows the picture of the CSS value it resembles", () => {
  for (const keyword of ["-moz-grid", "-moz-inline-grid", "-moz-stack"]) {
    const row = rows.find(found => found.property === "display" && found.keyword === keyword);
    assert.equal(row?.rowSvg, undefined, keyword);
  }
});

test("no two keywords of a property share a drawing unless they mean the same", () => {
  const groups = new Map<string, Set<string>>();
  for (const row of rows) {
    if (row.drawnSvg === undefined) {
      continue;
    }

    const key = `${row.property}\n${row.drawnSvg}`;
    groups.set(key, (groups.get(key) ?? new Set<string>()).add(withoutVendorPrefix(row.keyword)));
  }
  const lookalikes = [...groups]
    .filter(([, words]) => words.size > 1 && !SAME_MEANING.some(same => [...words].every(word => same.has(word))))
    .map(([key, words]) => `${key.split("\n")[0]}: ${[...words].join(", ")}`);
  assert.deepEqual(lookalikes, []);
});

// Rows whose page the catalog leaves without a description: the page then falls back to filler. Only ever lowered.
const MOST_UNDESCRIBED = 190;

test("every row has a description that says something, and a link", () => {
  const undescribed = rows.filter(row => row.description === "" || FILLER.test(row.description));
  assert.ok(undescribed.length <= MOST_UNDESCRIBED, `${undescribed.length} rows without a description`);
  const truncated = rows.filter(row => /[:,;]$/u.test(row.description.trim()));
  assert.ok(truncated.length <= 8, `${truncated.map(row => `${row.property}: ${row.keyword}`).join("; ")}`);
  const unlinked = rows.filter(row => !isFollowable(row.url));
  assert.deepEqual(
    unlinked.map(row => `${row.property}: ${row.keyword}`),
    []
  );
});
