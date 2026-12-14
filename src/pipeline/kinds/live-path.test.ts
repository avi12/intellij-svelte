import assert from "node:assert/strict";
import { test } from "node:test";

import { KINDS } from "./kinds.ts";
import { PROVIDER_KINDS } from "./provider-kinds.ts";

/**
 * How an edit of an entrypoint of each kind applies in a `dev` run, besides the descriptor, which the host's planner
 * diffs for every kind alike:
 * - provider kinds: the file is swapped into the provider table (`src/dev/server/providers.ts`), and the IDE is told
 *   to ask again; adding, editing, removing and renaming a file are the same swap.
 * - hot-update kinds: the entry carries a `hotUpdates` statement that puts an edited entrypoint into the running
 *   plugin and leaves the others alone.
 * - entry kinds: the entrypoint is imported by the generated entry, so an edit runs the changed chain again in the
 *   same process (`hot-core`, `session/tests/matrix.rs`), and a file added, removed or renamed rewrites the entry.
 * A new kind must be named here, so that someone decides which one it is.
 */
const HOT_UPDATE_KINDS = ["action", "runConfiguration"];
const ENTRY_KINDS = [
  "toolWindow",
  "settings",
  "editor",
  "background",
  "extension",
  "theme",
  "styledTheme",
  "fileIcons",
  "editorTabs",
  "projectBadges",
  "statusBar",
  "statusBarSurface",
  "toolbarWidget",
  "index",
  "injection",
  "extension-point",
  "projecttemplate",
  "sdk",
  "facet",
  "filetemplate",
  "checkin",
  "ideTest",
  "buildtool",
  "codeStyle",
  "error-reporter",
  "uri-handler",
  "language-model-tool",
  "json-schema"
];

test("every kind has a named live path, so a new kind cannot be added without deciding one", () => {
  const named = [...PROVIDER_KINDS, ...HOT_UPDATE_KINDS, ...ENTRY_KINDS];
  assert.deepEqual(
    named.filter((kind, index) => named.indexOf(kind) !== index),
    [],
    "named under two paths"
  );
  const unnamed = KINDS.map(kind => kind.kind).filter(kind => !named.includes(kind));
  assert.deepEqual(unnamed, [], "name each of these in HOT_UPDATE_KINDS or ENTRY_KINDS");
  const unknown = [...HOT_UPDATE_KINDS, ...ENTRY_KINDS].filter(kind => !KINDS.some(found => found.kind === kind));
  assert.deepEqual(unknown, [], "these name no kind");
});

test("a kind with no entrypoint adds no statement that would run an entrypoint again", () => {
  for (const kind of KINDS) {
    const { entryModule } = kind.contribute([]);
    assert.deepEqual(entryModule.hotUpdates ?? [], [], kind.kind);
  }
});
