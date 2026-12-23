import assert from "node:assert/strict";
import { test } from "node:test";

import { hostClassesIn, hostClassesOf, isHostExtension, nameOf, readNamingModules } from "./fixtures/host-classes.ts";
import type { HostClass } from "./fixtures/host-classes.ts";
import { readHostSources } from "./fixtures/host-sources.ts";

interface Excuse {
  readonly reason: string;
  readonly classes: readonly string[];
}

/**
 * Every class the build names in plugin.xml is a `HostExtension`, also where no IDE of today looks at a mark, so an IDE
 * that starts to look at one more point passes over none of ours. What the mark changes was read from the bytecode of
 * WebStorm 263 and Android Studio 262: these are the classes it would be wrong on.
 */
const NO_HOST_EXTENSION: readonly Excuse[] = [
  {
    reason: "It is an index.",
    classes: ["indexes.HostFileIndex", "language.naming.GrammarDeclarationIndex"]
  },
  {
    reason: "It lists what an index holds, so the IDE must leave it out of Go to Symbol where there is none.",
    classes: ["language.naming.GrammarGotoContributor"]
  },
  {
    reason: "The IDE detects a framework from an index of file contents.",
    classes: ["facets.HostFrameworkDetector"]
  },
  {
    reason: "It is no extension but a service, which keeps the settings of its one project.",
    classes: ["buildsystem.HostBuildLocalSettings", "buildsystem.HostBuildSettings"]
  }
];

/**
 * What an extension hands over and the IDE asks for its mark by itself, by the type it is: in dumb mode the IDE drops a
 * fix, a filter or a gutter icon without one, covers a hierarchy, and blocks the commit of a check.
 */
const ASKED_FOR_ITS_MARK = new Set([
  "ActionGroup",
  "AnAction",
  "CallHierarchyBrowserBase",
  "CommitCheck",
  "FileEditor",
  "Filter",
  "GutterIconRenderer",
  "IntentionAction",
  "LocalQuickFix",
  "PostfixTemplate",
  "SMTestLocator",
  "SuppressQuickFix",
  "ToggleAction",
  "TypeHierarchyBrowserBase"
]);

const classes = hostClassesOf(readHostSources());
const modules = readNamingModules(classes);
const registered = new Map(modules.flatMap(module => module.classes).map(one => [nameOf(one), one]));
const excused = NO_HOST_EXTENSION.flatMap(group => group.classes);

/** The names of those that are no `HostExtension`, with the classes they may extend beside them. */
function without({ named, among }: { named: readonly HostClass[]; among: readonly HostClass[] }) {
  return named
    .filter(
      one =>
        !isHostExtension({
          named: one,
          classes: among
        })
    )
    .map(nameOf);
}

function handedOver(among: readonly HostClass[]) {
  return among.filter(({ supertypes }) => supertypes.some(supertype => ASKED_FOR_ITS_MARK.has(supertype)));
}

const unmarked = without({
  named: [...registered.values()],
  among: classes
});

test("every module that names host classes names ones there are", () => {
  // A kind, a grammar's class, and what a development run opens a surface with
  for (const name of [
    "completion.HostCompletionContributor",
    "language.syntax.GrammarParserDefinition",
    "surface.DevSurfaceOpener"
  ]) {
    assert.ok(registered.has(name), name);
  }
  for (const module of modules) {
    assert.deepEqual(
      module.unknown,
      [],
      `${module.file} gives hostClass a name that is no class or package of host/src`
    );
    assert.ok(module.classes.length > 0, `${module.file} calls hostClass, and no class of the host is named there`);
  }
});

test("every class the build registers is a HostExtension", () => {
  assert.deepEqual(
    unmarked.filter(name => !excused.includes(name)),
    [],
    "implement HostExtension once the class keeps what it promises, or name it in NO_HOST_EXTENSION with the reason"
  );
});

test("a class is excused once, and only while the build registers it as no HostExtension", () => {
  assert.deepEqual(
    excused.filter((name, index) => excused.indexOf(name) !== index),
    [],
    "named twice in NO_HOST_EXTENSION"
  );
  assert.deepEqual(
    excused.filter(name => !unmarked.includes(name)),
    [],
    "remove it from NO_HOST_EXTENSION: it is a HostExtension, or nothing registers it"
  );
});

test("what an extension hands over is a HostExtension where the IDE asks for its mark", () => {
  assert.ok(handedOver(classes).some(one => nameOf(one) === "diagnostics.TextEditFix"));
  assert.deepEqual(
    without({
      named: handedOver(classes),
      among: classes
    }),
    [],
    "implement HostExtension, or the IDE leaves it out where there is no index"
  );
});

const SAMPLE = `package com.avi12.intellijsvelte.sample

/** Not one: HostExtension. */
class Unmarked(
  private val find: (String) -> Unit = {},
  id: Map<String, Int>
) : Base<String, Int>(id) {
  private class HostExtension
}

abstract class Marked :
  Base<String, Int>(),
  HostExtension {
  val it: HostExtension? = null
}

internal class Inherits(name: String) : Marked(name)

internal class Fix(
  private val text: String
) : IntentionAction,
  LocalQuickFix {
}

internal class Plain
`;

test("a class is a HostExtension by itself or by the host class it extends", () => {
  const declared = hostClassesIn(SAMPLE);
  assert.deepEqual(
    declared.map(named => [nameOf(named), named.supertypes]),
    [
      ["sample.Unmarked", ["Base"]],
      ["sample.Marked", ["Base", "HostExtension"]],
      ["sample.Inherits", ["Marked"]],
      ["sample.Fix", ["IntentionAction", "LocalQuickFix"]],
      ["sample.Plain", []]
    ]
  );
  assert.deepEqual(
    without({
      named: declared,
      among: declared
    }),
    ["sample.Unmarked", "sample.Fix", "sample.Plain"]
  );
  assert.deepEqual(handedOver(declared).map(nameOf), ["sample.Fix"]);
});
