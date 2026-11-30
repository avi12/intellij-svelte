import assert from "node:assert/strict";
import { test } from "node:test";

import { descriptorRestartReason, planReload, ReloadAction } from "./host-reload.ts";

const DESCRIPTOR_FILE = "src/main/resources/META-INF/plugin.xml";

function descriptor({ depends = "com.intellij.modules.platform", action = "Walk", extension = "toolWindow" }) {
  return `<idea-plugin>
  <id>com.example</id>
  <depends>${depends}</depends>
  <extensions defaultExtensionNs="com.intellij">
    <${extension} id="x"/>
  </extensions>
  <actions>
    <action id="a" text="${action}"/>
  </actions>
</idea-plugin>`;
}

function isNonDynamic(point: string) {
  return point === "com.intellij.projectService";
}

test("nothing changed needs nothing", () => {
  const files = new Map([["src/A.kt", "1"]]);
  assert.equal(
    planReload({
      before: files,
      after: files,
      descriptors: {
        before: "",
        after: ""
      }
    }).action,
    ReloadAction.NONE
  );
});

test("attached, a Kotlin change and an action text change ask for a restart, as a reload keeps the old descriptor", () => {
  const before = descriptor({});
  const plan = planReload({
    before: new Map([
      ["src/A.kt", "1"],
      [DESCRIPTOR_FILE, "a"]
    ]),
    after: new Map([
      ["src/A.kt", "2"],
      [DESCRIPTOR_FILE, "b"]
    ]),
    descriptors: {
      before,
      after: descriptor({ action: "Walk differently" })
    },
    isNonDynamic
  });
  assert.equal(plan.action, ReloadAction.RESTART);
  assert.match("reason" in plan ? plan.reason : "", /descriptor it read at start/u);
});

test("a new dependency or a non-dynamic extension point needs a restart, with the reason", () => {
  const before = descriptor({});
  assert.match(
    descriptorRestartReason({
      before,
      after: descriptor({ depends: "com.intellij.modules.jcef" })
    }) ?? "",
    /plugins it depends on/u
  );
  assert.match(
    descriptorRestartReason({
      before,
      after: descriptor({ extension: "projectService" }),
      isNonDynamic
    }) ?? "",
    /com\.intellij\.projectService/u
  );
  assert.equal(
    descriptorRestartReason({
      before,
      after: descriptor({ extension: "notificationGroup" }),
      isNonDynamic
    }),
    undefined
  );
});

test("attached, a descriptor-only change asks for a restart; in a sandbox it applies", () => {
  const files = new Map([[DESCRIPTOR_FILE, "1"]]);
  const plan = planReload({
    before: files,
    after: new Map([[DESCRIPTOR_FILE, "2"]]),
    descriptors: {
      before: descriptor({ action: "Walk" }),
      after: descriptor({ action: "Walk again" })
    },
    isNonDynamic
  });
  assert.equal(plan.action, ReloadAction.RESTART);
  assert.equal(
    planReload({
      before: files,
      after: new Map([[DESCRIPTOR_FILE, "2"]]),
      descriptors: {
        before: descriptor({ action: "Walk" }),
        after: descriptor({ action: "Walk again" })
      },
      isNonDynamic,
      canApply: true
    }).action,
    ReloadAction.APPLY
  );
});

test("theme files are applied live, and with code beside them the code is swapped", () => {
  const before = new Map([
    ["src/main/resources/themes/dusk.theme.json", "a"],
    ["src/main/resources/colorSchemes/dusk.xml", "a"]
  ]);
  const descriptors = {
    before: "",
    after: ""
  };
  const plan = planReload({
    before,
    after: new Map([
      ["src/main/resources/themes/dusk.theme.json", "b"],
      ["src/main/resources/colorSchemes/dusk.xml", "b"]
    ]),
    descriptors
  });
  assert.equal(plan.action, ReloadAction.LIVE);
  const withCode = planReload({
    before,
    after: new Map([
      ["src/main/resources/themes/dusk.theme.json", "b"],
      ["src/main/kotlin/A.kt", "b"]
    ]),
    descriptors
  });
  assert.equal(withCode.action, ReloadAction.SWAP);
});

test("a sandbox applies descriptor, settings and icon edits live, after swapping any code beside them", () => {
  const before = new Map([
    [DESCRIPTOR_FILE, "a"],
    ["src/main/resources/intellij-svelte-dev.json", "a"],
    ["src/main/resources/intellij-svelte.properties", "a"],
    ["src/main/resources/icons/run.svg", "a"]
  ]);
  const after = new Map([
    [DESCRIPTOR_FILE, "b"],
    ["src/main/resources/intellij-svelte-dev.json", "b"],
    ["src/main/resources/intellij-svelte.properties", "b"],
    ["src/main/resources/icons/run.svg", "b"],
    ["src/main/resources/icons/new.png", "b"]
  ]);
  const descriptors = {
    before: descriptor({}),
    after: descriptor({ depends: "com.intellij.modules.lang" })
  };
  assert.equal(
    planReload({
      before,
      after,
      descriptors,
      canApply: true
    }).action,
    ReloadAction.APPLY
  );
  assert.equal(
    planReload({
      before,
      after,
      descriptors
    }).action,
    ReloadAction.RESTART
  );

  const withCode = planReload({
    before,
    after: new Map([...after, ["src/main/kotlin/Shim.kt", "b"]]),
    descriptors,
    canApply: true
  });
  assert.deepEqual([withCode.action, "isApplied" in withCode && withCode.isApplied], [ReloadAction.SWAP, true]);
});

test("an optional dependency's descriptor applies live, a resource bundle the IDE reads as the plugin loads reloads it", () => {
  const optional = planReload({
    before: new Map([["src/main/resources/META-INF/optional.xml", "a"]]),
    after: new Map([["src/main/resources/META-INF/optional.xml", "b"]]),
    descriptors: {
      before: "",
      after: ""
    },
    canApply: true
  });
  assert.equal(optional.action, ReloadAction.APPLY);
  const plan = planReload({
    before: new Map([["src/main/resources/messages/Bundle.properties", "a"]]),
    after: new Map([["src/main/resources/messages/Bundle.properties", "b"]]),
    descriptors: {
      before: "",
      after: ""
    },
    canApply: true
  });
  assert.equal(plan.action, ReloadAction.RELOAD);
});

test("an edit of the host's code alone is swapped into the running plugin", () => {
  const descriptors = {
    before: "",
    after: ""
  };
  const plan = planReload({
    before: new Map([["src/main/kotlin/A.kt", "1"]]),
    after: new Map([["src/main/kotlin/A.kt", "2"]]),
    descriptors
  });
  assert.equal(plan.action, ReloadAction.SWAP);
  const withResource = planReload({
    before: new Map([["src/main/kotlin/A.kt", "1"]]),
    after: new Map([
      ["src/main/kotlin/A.kt", "2"],
      ["src/main/resources/intellij-svelte.properties", "2"]
    ]),
    descriptors
  });
  assert.equal(withResource.action, ReloadAction.RELOAD);
});

test("an edit of the plugin's own extension points is a restart, since a reload keeps the descriptor read at start", () => {
  function descriptor(point: string) {
    return `<idea-plugin>
  <extensionPoints>
    <extensionPoint name="${point}" interface="java.lang.Runnable" dynamic="true"/>
  </extensionPoints>
</idea-plugin>
`;
  }

  function plan(descriptors: { before: string; after: string }) {
    return planReload({
      before: new Map([[DESCRIPTOR_FILE, descriptors.before]]),
      after: new Map([[DESCRIPTOR_FILE, descriptors.after]]),
      descriptors,
      canApply: true
    });
  }

  assert.deepEqual(
    plan({
      before: descriptor("a"),
      after: descriptor("b")
    }),
    {
      action: ReloadAction.RESTART,
      reason: "the extension points it declares changed in plugin.xml, and the IDE reads that only at start",
      forcedBy: [DESCRIPTOR_FILE]
    }
  );
  // Another edit of the jar's descriptor still applies live
  assert.equal(
    plan({
      before: descriptor("a"),
      after: descriptor("a").replace("</idea-plugin>", "<description>x</description></idea-plugin>")
    }).action,
    ReloadAction.APPLY
  );
});

test("in a sandbox a new dependency is linked already, and a reload names the files that forced it", () => {
  const plan = planReload({
    before: new Map([
      [DESCRIPTOR_FILE, "a"],
      ["src/main/resources/messages/Bundle.properties", "a"]
    ]),
    after: new Map([
      [DESCRIPTOR_FILE, "b"],
      ["src/main/resources/messages/Bundle.properties", "b"]
    ]),
    descriptors: {
      before: descriptor({}),
      after: descriptor({
        depends: "org.jetbrains.plugins.textmate"
      })
    },
    canApply: true
  });
  assert.equal(plan.action, ReloadAction.RELOAD);
  assert.deepEqual("forcedBy" in plan && plan.forcedBy, ["src/main/resources/messages/Bundle.properties"]);
});

test("in a sandbox a reload with a changed jar descriptor is a restart, since the reload keeps the old one", () => {
  const files = [DESCRIPTOR_FILE, "src/main/resources/fileTemplates/Toy.ft"];
  const plan = planReload({
    before: new Map(files.map(file => [file, "a"])),
    after: new Map(files.map(file => [file, "b"])),
    descriptors: {
      before: descriptor({ action: "Walk" }),
      after: descriptor({ action: "Walk again" })
    },
    canApply: true
  });
  assert.equal(plan.action, ReloadAction.RESTART);
});

test("a language's grammar or server applies live, from the host project's app folder", () => {
  const plan = planReload({
    before: new Map([["app/textmate/toy/toy.tmLanguage.json", "a"]]),
    after: new Map([
      ["app/textmate/toy/toy.tmLanguage.json", "b"],
      ["app/lsp/toy/server.mjs", "b"]
    ]),
    descriptors: {
      before: "",
      after: ""
    },
    canApply: true
  });
  assert.equal(plan.action, ReloadAction.APPLY);
});

test("a language's classes and the plugin the compile needs for them are swapped in, not reloaded", () => {
  const plan = planReload({
    before: new Map([["gradle.properties", "a"]]),
    after: new Map([
      ["gradle.properties", "b"],
      ["src/main/kotlin/com/avi12/intellijsvelte/generated/ToyLanguage.kt", "b"],
      ["src/main/resources/intellij-svelte-dev.json", "b"]
    ]),
    descriptors: {
      before: "",
      after: ""
    },
    canApply: true
  });
  assert.deepEqual([plan.action, "isApplied" in plan && plan.isApplied], [ReloadAction.SWAP, true]);
});

test("a resource file a contribution reads applies live, any other one reloads", () => {
  const template = "src/main/resources/liveTemplates/Toy.xml";
  function plan(liveResources: ReadonlySet<string>) {
    return planReload({
      before: new Map([[template, "1"]]),
      after: new Map([[template, "2"]]),
      descriptors: {
        before: "",
        after: ""
      },
      canApply: true,
      liveResources
    }).action;
  }

  assert.equal(plan(new Set([template])), ReloadAction.APPLY);
  assert.equal(plan(new Set()), ReloadAction.RELOAD);
});
