import assert from "node:assert/strict";
import { test } from "node:test";

import { hostClassesIn, isDumbAware, nameOf, readHostClasses, readKindModules } from "./fixtures/host-classes.ts";

interface Excuse {
  readonly reason: string;
  readonly classes: readonly string[];
}

/**
 * A project may never get an index, and until it has one the platform passes over every extension that is not marked
 * `DumbAware`. The host's extensions answer from the app, so each class a kind registers carries the mark, or stands
 * here once with the reason it needs none. What the platform filters was read from the bytecode of WebStorm 263 and
 * Android Studio 262: a point is safe to leave unmarked only when nothing that asks it looks at the mark.
 */
const UNMARKED: readonly Excuse[] = [
  {
    reason: "The platform asks every extension of this point, with an index or without.",
    classes: [
      "buildsystem.HostBuildProjectTaskRunner",
      "buildsystem.HostBuildSystemManager",
      "buildsystem.HostUnlinkedBuildAware",
      "checkin.HostCommitMessageProvider",
      "completion.CompletionDocumentationProvider",
      "completion.CompletionTriggerHandler",
      "completion.inline.HostInlineCompletionProvider",
      "cosmetics.HostProjectViewDecorator",
      "coverage.HostCoverageEngine",
      "coverage.HostCoverageProgramRunner",
      "coverage.HostCoverageRunner",
      "css.HostCssUsagesProvider",
      "debug.HostBreakpointType",
      "debug.HostDebugRunner",
      "editoractions.HostJoinLinesHandler",
      "editoractions.HostPasteProcessor",
      "editoractions.HostSelectionHandler",
      "editoractions.HostSmartEnterProcessor",
      "editoractions.HostStatementMover",
      "errors.HostErrorReportSubmitter",
      "facets.HostFacetType",
      "formatting.HostFormattingService",
      "formatting.HostIndentOptionsProvider",
      "formatting.HostRightMarginModifier",
      "highlighting.HostHighlightingColorPage",
      "hover.HostDocumentationTargetProvider",
      "inlays.hints.HintClickHandler",
      "inlays.hints.HintsLanguageProvider",
      "livetemplates.HostTemplateFunction",
      "mcp.HostMcpToolsProvider",
      "projecttree.HostTreeDecorator",
      "references.HostGotoDeclarationHandler",
      "references.HostGotoSuperHandler",
      "references.HostReferenceContributor",
      "references.HostTypeDeclarationProvider",
      "references.HostUsageTypeProvider",
      "sdk.HostSdkType",
      "search.HostSearchItemsProviderFactory",
      "search.HostSearchTabFactory",
      "services.HostServiceViewContributor",
      "settings.HostConfigurable",
      "settings.HostSearchableOptions",
      "spelling.HostDictionaryProvider",
      "statusbar.HostStatusBarWidgetFactory",
      "structure.HostBreadcrumbLanguages",
      "structure.HostBreadcrumbsCollector",
      "structure.HostStructureViewFactory",
      "templates.HostModuleType",
      "templates.HostProjectGenerator",
      "uri.HostUriHandler",
      "vcs.HostVcs",
      "vcs.HostVcsRootChecker",
      "vcs.log.HostLogProvider",
      "vcslog.HostLogColumn"
    ]
  },
  {
    reason: "The platform asks the class whatever the index, and filters what it hands over, which is dumb-aware.",
    classes: [
      // HostCheckinHandler
      "checkin.HostCheckinHandlerFactory",
      // HostPostfixTemplate
      "postfix.HostPostfixTemplateProvider",
      // HostConsoleFilter
      "run.console.HostConsoleFilterProvider"
    ]
  },
  {
    reason: "The platform starts a ProjectActivity as the project opens, and waits for no index.",
    classes: [
      "gutter.text.GutterTextStartupActivity",
      "harness.IdeTestStartupActivity",
      "inlays.InlayStartupActivity",
      "inlays.PreviewStartupActivity",
      "spelling.SpellingStartupActivity",
      "surface.BuildToolStartupActivity",
      "surface.HostStartupActivity"
    ]
  },
  {
    reason: "It is no extension: the build system's manager makes it, or it is a service of the project.",
    classes: [
      "buildsystem.HostBuildLocalSettings",
      "buildsystem.HostBuildResolver",
      "buildsystem.HostBuildSettings",
      "buildsystem.HostBuildTaskManager"
    ]
  },
  {
    reason: "What it extends in the platform is DumbAware already.",
    classes: ["buildsystem.HostBuildToolWindowFactory", "cosmetics.HostEditorTabTitleProvider"]
  },
  {
    reason: "A mark changes nothing: CodeVisionPass draws no code vision at all while there is no index.",
    classes: ["insight.HostCodeVisionProvider"]
  },
  {
    reason: "A mark changes nothing: MoveHandler asks no handler but the one for files while there is no index.",
    classes: ["refactoring.HostMoveHandler"]
  },
  {
    reason: "A mark changes nothing: the Run Anything popup lists nothing while there is no index.",
    classes: ["run.anything.HostRunAnythingProvider"]
  },
  {
    reason: "A mark changes nothing: the IDE switches off the action that asks for it while there is no index.",
    classes: [
      // Call Hierarchy and Type Hierarchy
      "hierarchy.HostCallHierarchyProvider",
      "hierarchy.HostTypeHierarchyProvider",
      // Inline
      "refactoring.HostInlineHandler",
      // Introduce and Extract
      "refactoring.HostRefactoringSupport",
      // Go to Implementation
      "references.HostImplementationsSearch",
      // Find Usages; a search from code runs, as it walks the project's files and reads no index
      "references.HostReferencesSearch",
      // Go to Test
      "run.tests.HostTestFinder",
      // Surround With
      "surround.HostSurroundDescriptor"
    ]
  },
  {
    reason: "It needs the index: the platform detects a framework from an index of file contents.",
    classes: ["facets.HostFrameworkDetector"]
  },
  {
    reason: "It is an index.",
    classes: ["indexes.HostFileIndex"]
  }
];

const classes = readHostClasses();
const modules = readKindModules(classes);
const registered = new Map(modules.flatMap(module => module.classes).map(one => [nameOf(one), one]));
const unmarked = [...registered]
  .filter(
    ([, named]) =>
      !isDumbAware({
        named,
        classes
      })
  )
  .map(([name]) => name);
const excused = UNMARKED.flatMap(group => group.classes);

test("every module of the kinds that names host classes names ones there are", () => {
  assert.ok(registered.has("completion.HostCompletionContributor"));
  for (const module of modules) {
    assert.deepEqual(
      module.unknown,
      [],
      `${module.file} gives hostClass a name that is no class or package of host/src`
    );
    assert.ok(module.classes.length > 0, `${module.file} calls hostClass, and no class of the host is named there`);
  }
});

test("every host class a kind registers works in a project without an index", () => {
  assert.deepEqual(
    unmarked.filter(name => !excused.includes(name)),
    [],
    "add DumbAware to the class once nothing it calls reads an index, or name it in UNMARKED with the reason"
  );
});

test("a class is excused once, and only while a kind registers it without the mark", () => {
  assert.deepEqual(
    excused.filter((name, index) => excused.indexOf(name) !== index),
    [],
    "named twice in UNMARKED"
  );
  assert.deepEqual(
    excused.filter(name => !unmarked.includes(name)),
    [],
    "remove it from UNMARKED: it is marked, or no kind registers it"
  );
});

const SAMPLE = `package com.avi12.intellijsvelte.sample

/** Not one: DumbAware. */
class Unmarked(
  private val find: (String) -> Unit = {},
  id: Map<String, Int>
) : Base<String, Int>(id) {
  private class DumbAware
}

abstract class Marked :
  Base<String, Int>(),
  DumbAware {
  val it: DumbAware? = null
}

internal class Inherits(name: String) : Marked(name)

internal class Plain
`;

test("a mark is read from the class or from the host class it extends", () => {
  const declared = hostClassesIn(SAMPLE);
  assert.deepEqual(
    declared.map(named => [
      nameOf(named),
      named.supertypes,
      isDumbAware({
        named,
        classes: declared
      })
    ]),
    [
      ["sample.Unmarked", ["Base"], false],
      ["sample.Marked", ["Base", "DumbAware"], true],
      ["sample.Inherits", ["Marked"], true],
      ["sample.Plain", [], false]
    ]
  );
});
