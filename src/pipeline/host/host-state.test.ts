import assert from "node:assert/strict";
import { test } from "node:test";

import { hostClassesOf, isHostExtension, nameOf, readNamingModules } from "./fixtures/host-classes.ts";
import { readHostSources } from "./fixtures/host-sources.ts";
import { mutablePropertiesIn } from "./fixtures/host-state.ts";

interface Kept {
  readonly reason: string;
  readonly properties: readonly string[];
}

/**
 * Every project and thread shares an extension, an `object` and a property of a file, and one window may hold several
 * projects. What belongs to a project or a call lives in a service of the project, so nothing here can change but these.
 */
const KEPT: readonly Kept[] = [
  {
    reason: "The IDE has one user and one mouse, and only its UI thread touches it.",
    properties: [
      "ui.interaction.ActiveDrag.payload",
      "ui.style.motion.StyleMotions.states",
      "ui.widgets.overlay.orphans",
      "ui.widgets.overlay.popups"
    ]
  },
  {
    reason: "A concurrent cache of what is the same for every project: a font, a drawing, a key of the platform.",
    properties: [
      "language.images.ImageIcons.decoded",
      "language.images.ImageIcons.texts",
      "language.images.TextDrawing.FILES",
      "run.before.HostBeforeRunProvider.Keys.byId",
      "ui.style.FontFiles.loaded"
    ]
  },
  {
    reason: "Something the IDE does once, or a number it gives out, changed by one atomic step.",
    properties: ["actions.ActionGroups.isChecked", "customeditor.tabNumbers", "decorations.ColorReport.reported"]
  },
  {
    reason: "The IDE makes an instance for each project.",
    properties: ["buildsystem.HostBuildSettings.isWatched", "vcs.HostVcs.listening", "vcs.log.HostLogProvider.read"]
  },
  {
    reason: "The IDE makes an instance for each commit, each settings window and each inspection profile.",
    properties: [
      "checkin.HostCheckinHandler.checked",
      "diagnostics.HostInspection.stored",
      "settings.HostConfigurable.shown"
    ]
  },
  {
    reason: "The IDE's own id of each task tells the tasks of all projects apart.",
    properties: ["buildsystem.HostBuildResolver.running"]
  },
  {
    reason: "A development run's, of which the IDE has one.",
    properties: [
      "dev.SwapRedraw.answered",
      "dev.errors.IdeErrorWatch.users",
      "dev.exchange.DevNotices.shown",
      "dev.hot.HotInstances.lastRead",
      "dev.hot.HotOverrides.isAsking",
      "dev.hot.HotOverrides.lastRead",
      "dev.hot.HotOverrides.registered",
      "dev.hot.HotOverrides.skipping",
      "dev.hot.HotPatches.patched",
      "dev.hot.SETTLING",
      "dev.hot.STARTERS",
      "dev.hot.STATEMENTS"
    ]
  }
];

const sources = readHostSources();
const classes = hostClassesOf(sources);
const extensions = new Set(
  [
    ...readNamingModules(classes).flatMap(module => module.classes),
    ...classes.filter(named =>
      isHostExtension({
        named,
        classes
      })
    )
  ].map(nameOf)
);
const changing = sources
  .flatMap(({ kotlin }) => mutablePropertiesIn(kotlin))
  .filter(({ owner, isShared }) => isShared || extensions.has(owner))
  .map(({ name }) => name);
const kept = KEPT.flatMap(({ properties }) => properties);

test("an extension and an object keep nothing that changes", () => {
  assert.deepEqual(
    changing.filter(name => !kept.includes(name)),
    [],
    "keep it in a service of the project, as a value swapped whole or in a concurrent collection, or name it in KEPT with the reason"
  );
});

test("a property is excused once, and only while it is there and can change", () => {
  assert.deepEqual(
    kept.filter((name, index) => kept.indexOf(name) !== index),
    [],
    "named twice in KEPT"
  );
  assert.deepEqual(
    kept.filter(name => !changing.includes(name)),
    [],
    "remove it from KEPT"
  );
});

const SAMPLE = `package com.avi12.intellijsvelte.sample

private const val LIMIT = 4
private val answers = mutableMapOf<String, Int>()
private val KEY = Key.create<MutableSet<String>>("sample")
internal val lastOf: Int get() = answers.size

class Extension(
  private val project: Project,
  private var asked: Int = 0
) : Base(),
  HostExtension {
  private val sizes by lazy { ConcurrentHashMap<String, List<Int>>() }
  private val spec by HostSettings.derived { parse(HostSettings.valueOf(NAME)) }

  @Volatile
  private var last: String? = null

  private val names: List<String>
    get() {
      val found = mutableListOf<String>()
      return found
    }

  fun ask() {
    var count = 0
    val seen = HashSet<String>()
  }

  private class Call(
    var isDone: Boolean
  )

  private companion object {
    const val NAME = "sample"
    val pending = AtomicReference<String?>()
  }
}

internal object Shared {
  private val all: MutableMap<String, String> =
    Collections.synchronizedMap(
      WeakHashMap()
    )
  val none = emptyList<String>()
}
`;

test("a property that can change is found where it is kept", () => {
  assert.deepEqual(
    mutablePropertiesIn(SAMPLE).map(({ owner, name, isShared }) => [owner, name.slice(owner.length + 1), isShared]),
    [
      ["sample", "answers", true],
      ["sample.Extension", "asked", false],
      ["sample.Extension", "sizes", false],
      ["sample.Extension", "last", false],
      ["sample.Extension.Call", "isDone", false],
      ["sample.Extension", "pending", true],
      ["sample.Shared", "all", true]
    ]
  );
});
