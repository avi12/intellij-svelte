import assert from "node:assert/strict";
import { test } from "node:test";

import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import { EXTENSION_NEEDS } from "#src/extensions/needs.js";

import { planExtension } from "./extensions.ts";
import type { RawExtension } from "./extensions.ts";

function plan({ extension, isStrict = true }: { extension: RawExtension; isStrict?: boolean }) {
  return planExtension({
    model: EXTENSION_MODEL,
    extension,
    id: "demo",
    isStrict
  });
}

function classBody(extension: RawExtension) {
  const { text } = plan({ extension }).kotlin;
  return text.slice(text.indexOf("class Ext"));
}

function noop() {}
const PROJECT = "com\\.intellij\\.openapi\\.project\\.Project";

test("a suspend method is awaited and answers Unit when Node does not", () => {
  assert.equal(
    classBody({
      point: "com.intellij.startup",
      implementation: {
        execute: noop
      }
    }),
    [
      "class ExtDemo : demo.Startup, com.avi12.intellijsvelte.extensions.HostExtension {",
      "  override suspend fun execute(p0: com.intellij.openapi.project.Project): Unit =",
      '    ExtensionCall.suspending("demo", "execute", listOf<Any?>(p0), ValueKind.UNIT) ?: Unit',
      "}",
      ""
    ].join("\n")
  );
});

test("a void method notifies, and only the methods the file gives are overridden", () => {
  const body = classBody({
    point: "com.intellij.listener",
    implementation: {
      changed: noop
    }
  });
  assert.match(
    body,
    /override fun changed\(p0: String, p1: Int\) \{\n {4}ExtensionCall\.tell\("demo", "changed", listOf<Any\?>\(p0, p1\)\)/u
  );
  assert.doesNotMatch(body, /closed/u);
});

test("a method that answers waits cancellably and falls back to the zero of its kind", () => {
  const body = classBody({
    point: "com.intellij.checker",
    implementation: {
      isReady: noop,
      getTitle: "Demo",
      names: noop
    }
  });
  assert.match(
    body,
    new RegExp(
      `override fun isReady\\(p0: ${PROJECT}\\): Boolean =\\n {4}ExtensionCall\\.ask\\("demo", "isReady", listOf<Any\\?>\\(p0\\), Waiting\\.cancellable\\(5000\\), ValueKind\\.BOOLEAN\\) \\?: false`,
      "u"
    )
  );
  assert.match(body, /override fun getTitle\(\): String = "Demo"/u);
  assert.match(body, /ValueKind\.listOf\(ValueKind\.TEXT\)\) \?: emptyList\(\)/u);
});

test("a wait override replaces the default, and an unanswered enum throws because it has no zero", () => {
  const body = classBody({
    point: "com.intellij.checker",
    implementation: {
      isReady: noop,
      getTitle: "t"
    },
    options: {
      waits: {
        isReady: {
          wait: "wait-edt-bounded",
          timeoutMs: 30
        }
      }
    }
  });
  assert.match(body, /Waiting\.edtBounded\(30\)/u);
  assert.match(
    classBody({
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "t",
        level: noop
      }
    }),
    /override fun level\(\): demo\.Level =\n.*\?: ExtensionCall\.unanswered\(\)/u
  );
});

test("an object of the IDE is answered by handle", () => {
  assert.match(
    classBody({
      point: "com.intellij.painter",
      implementation: {
        icon: noop
      }
    }),
    /override fun icon\(\)[\s\S]*ValueKind\.jvm\(\)/u
  );
});

test("a base class is extended with its constructor, and arguments are made up when they are plain", () => {
  assert.match(
    classBody({
      point: "com.intellij.worker",
      implementation: {
        work: noop
      }
    }),
    /class ExtDemo : demo\.Worker\(\), com\.avi12\.intellijsvelte\.extensions\.HostExtension \{/u
  );
  assert.match(
    classBody({
      point: "com.intellij.needy",
      implementation: {
        work: noop
      }
    }),
    /class ExtDemo : demo\.Needy\("", 0\), com\.avi12\.intellijsvelte\.extensions\.HostExtension \{/u
  );
});

test("a type parameter is given its bound", () => {
  assert.match(
    classBody({
      point: "com.intellij.generic",
      implementation: {
        handle: noop
      }
    }),
    /class ExtDemo : demo\.Generic<CharSequence>, com\.avi12\.intellijsvelte\.extensions\.HostExtension \{\n {2}override fun handle\(p0: CharSequence\)/u
  );
});

test("an extension runs without an index unless its file says it needs one", () => {
  const extension = {
    point: "com.intellij.startup",
    implementation: {
      execute: noop
    }
  };
  assert.match(
    classBody({
      ...extension,
      options: {
        needs: []
      }
    }),
    /^class ExtDemo : demo\.Startup, com\.avi12\.intellijsvelte\.extensions\.HostExtension \{/u
  );
  // Each name the options take is one the generator knows
  for (const need of EXTENSION_NEEDS) {
    assert.match(
      classBody({
        ...extension,
        options: {
          needs: [need]
        }
      }),
      /^class ExtDemo : demo\.Startup \{/u
    );
  }
});

test("the point's element and the answers' shapes are what the descriptor and the app need", () => {
  const planned = plan({
    extension: {
      point: "com.intellij.checker",
      implementation: {
        isReady: noop,
        getTitle: "Demo"
      }
    }
  });
  assert.deepEqual(planned.xml, ['<checker implementation="com.avi12.intellijsvelte.generated.ExtDemo"/>']);
  assert.deepEqual(planned.shapes, {
    isReady: {
      kind: "boolean",
      isNullable: false
    }
  });
});

test("a bean point names the class in its own attribute and takes the others from the options", () => {
  const planned = plan({
    extension: {
      point: "com.intellij.panel",
      implementation: {
        changed: noop
      },
      options: {
        attributes: {
          id: "main"
        }
      }
    }
  });
  assert.deepEqual(planned.xml, ['<panel factoryClass="com.avi12.intellijsvelte.generated.ExtDemo" id="main"/>']);
  assert.throws(
    () =>
      plan({
        extension: {
          point: "com.intellij.panel",
          implementation: {
            changed: noop
          }
        }
      }),
    /needs the attribute id/u
  );
  assert.throws(
    () =>
      plan({
        extension: {
          point: "com.intellij.panel",
          implementation: {
            changed: noop
          },
          options: {
            attributes: {
              id: "x",
              nope: "y"
            }
          }
        }
      }),
    /nope is not an attribute/u
  );
});

test("a point of another bundled plugin names that plugin and its namespace", () => {
  const planned = plan({
    extension: {
      point: "org.other.foreign",
      implementation: {
        changed: noop
      }
    }
  });
  assert.equal(planned.plugin, "org.other");
  assert.equal(planned.namespace, "org.other");
  assert.deepEqual(planned.xml, ['<foreign implementation="com.avi12.intellijsvelte.generated.ExtDemo"/>']);
});

test("a mistake is reported with the extension, the point and the fix", () => {
  const cases: readonly [RawExtension, RegExp][] = [
    [
      {
        point: "com.intellij.listnr",
        implementation: {}
      },
      /no such point; did you mean com\.intellij\.listener/u
    ],
    [
      {
        point: "com.intellij.secret",
        implementation: {}
      },
      /Internal.*allowInternal/u
    ],
    [
      {
        point: "com.intellij.sealed",
        implementation: {}
      },
      /NonExtendable/u
    ],
    [
      {
        point: "com.intellij.data",
        implementation: {}
      },
      /XML attributes only.*declarative/u
    ],
    [
      {
        point: "com.intellij.listener",
        implementation: {}
      },
      /changed must be implemented/u
    ],
    [
      {
        point: "com.intellij.listener",
        implementation: {
          changed: noop,
          closd: noop
        }
      },
      /closd is not a method of demo\.Listener; its methods are changed, closed/u
    ]
  ];
  for (const [extension, message] of cases) {
    assert.throws(() => plan({ extension }), message);
  }
});

test("without strictness every method that can be answered is overridden and the rest left alone", () => {
  const { text } = plan({
    extension: {
      point: "com.intellij.checker",
      implementation: {}
    },
    isStrict: false
  }).kotlin;
  assert.match(text, /override fun isReady/u);
  assert.match(text, /override fun names/u);
  assert.match(text, /override fun level/u);
  assert.doesNotMatch(text, /frozen/u);
});
