import assert from "node:assert/strict";
import { test } from "node:test";

import { filesAsking, HOST_QUESTIONS } from "./fixtures/host-questions.ts";
import { readHostSources } from "./fixtures/host-sources.ts";
import type { KotlinFile } from "./fixtures/host-sources.ts";

/** The files that ask the platform themselves, each with the reason its question has no other answer. */
const EXCUSED: Readonly<Record<string, string>> = {
  "split/backend/BackendWire.kt": "the frontend names the project of its call, and the platform has no other lookup"
};

/** A line of Kotlin that asks each question, by the question. */
const SAMPLES: Readonly<Record<string, readonly string[]>> = {
  "Is there an index?": [
    "if (DumbService.isDumb(project)) return",
    "val found = smartReadAction(project) { find() }",
    "} catch (_: IndexNotReadyException) {"
  ],
  "Is there a browser?": ["val isEnabled = JBCefApp.isSupported()"],
  "Is there a terminal?": [
    "if (manager.getToolWindow(TerminalToolWindowFactory.TOOL_WINDOW_ID) == null) return",
    "val tabs = TerminalToolWindowManager.getInstance(project)",
    'val hasTerminal = ToolWindowManager.getInstance(project).getToolWindow("Terminal") != null'
  ],
  "Which project is this?": [
    "val project = ProjectManager.getInstance().openProjects.first()",
    "val project = manager.openProjects.first()",
    "val project = ProjectUtil.getProjectForComponent(panel)",
    "val project = IdeFocusManager.getGlobalInstance().lastFocusedFrame?.project",
    "val project = ProjectLocator.getInstance().guessProjectForFile(file)",
    "val project = ProjectUtil.getActiveProject()"
  ],
  "Which product does it run in?": [
    "if (PlatformUtils.isWebStorm()) return",
    'val isFocus = ApplicationInfo.getInstance().build.productCode == "FC"',
    'val isFocus = ApplicationNamesInfo.getInstance().fullProductName.contains("Focus")'
  ],
  "Does the platform call this without an index?": ["  DumbAware {", "  override fun isDumbAware(): Boolean = true"]
};

const sources = readHostSources();

function fileOf({ kotlin, file = "sample/Sample.kt", sourceSet = "main" }: Partial<KotlinFile> & { kotlin: string }) {
  const source: KotlinFile = {
    file,
    sourceSet,
    kotlin
  };
  return source;
}

for (const asked of HOST_QUESTIONS) {
  const { question, homes, fix } = asked;

  test(`"${question}" is asked in one place`, () => {
    const elsewhere = filesAsking({
      asked,
      sources
    });
    assert.deepEqual(
      elsewhere.filter(file => !(file in EXCUSED)),
      [],
      fix
    );
  });

  test(`"${question}" is seen in a file that asks it, and not in a comment or its own place`, () => {
    const samples = SAMPLES[question] ?? [];
    assert.ok(samples.length > 0, "give the question a sample");
    for (const kotlin of samples) {
      assert.deepEqual(
        filesAsking({
          asked,
          sources: [
            fileOf({ kotlin }),
            fileOf({
              file: "sample/Comment.kt",
              kotlin: `// ${kotlin}`
            }),
            ...homes.map(home =>
              fileOf({
                file: home.endsWith("/") ? `${home}Sample.kt` : home,
                kotlin
              })
            )
          ]
        }),
        ["sample/Sample.kt"],
        kotlin
      );
    }
  });
}

test("a file is excused only while it asks", () => {
  const asking = new Set(
    HOST_QUESTIONS.flatMap(asked =>
      filesAsking({
        asked,
        sources
      })
    )
  );
  assert.deepEqual(
    Object.keys(EXCUSED).filter(file => !asking.has(file)),
    []
  );
});
