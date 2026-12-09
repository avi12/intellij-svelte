import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";

import type { Model } from "#src/metadata/model.js";

import { PROJECT_STYLE } from "./render/import-style.ts";
import { generateBridge } from "./render/render-project.ts";
import { selectClasses } from "./select.ts";
import { parseMethodSignature } from "./signature.ts";

type ModelType = Model["types"][number];
type Member = ModelType["members"][number];

const GOLDEN = new URL("fixtures/golden/", import.meta.url);

function member(overrides: Partial<Member> & Pick<Member, "name" | "jvmDescriptor" | "returnType">) {
  return {
    parameters: [],
    isStatic: false,
    isAbstract: false,
    isSuspend: false,
    apiStatus: [],
    ...overrides
  };
}

const MODEL: Model = {
  schemaVersion: 2,
  classes: {},
  build: "FIXTURE-1",
  depth: 1,
  extensionPoints: [],
  listenerTopics: [
    {
      listenerInterface: "com.x.OpenListener",
      topicClass: "com.x.OpenListener",
      topicField: "TOPIC",
      area: "project",
      uses: 1
    }
  ],
  types: [
    {
      name: "com.x.Project",
      kind: "interface",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: [
        member({
          name: "getName",
          jvmDescriptor: "()Ljava/lang/String;",
          returnType: "java.lang.String",
          isReturnNullable: false
        }),
        member({
          name: "getFiles",
          jvmDescriptor: "(I)Ljava/util/List;",
          signature: "(I)Ljava/util/List<Lcom/x/File;>;",
          parameters: [
            {
              name: "limit",
              type: "int"
            }
          ],
          returnType: "java.util.List",
          isReturnNullable: true
        }),
        member({
          name: "hidden",
          jvmDescriptor: "()V",
          returnType: "void",
          apiStatus: ["internal"]
        }),
        member({
          name: "later",
          jvmDescriptor: "(Lkotlin/coroutines/Continuation;)Ljava/lang/Object;",
          returnType: "java.lang.Object",
          isSuspend: true
        }),
        member({
          name: "old",
          jvmDescriptor: "(Lcom/x/Mode;)V",
          parameters: [{ type: "com.x.Mode" }],
          returnType: "void",
          apiStatus: ["deprecated"]
        }),
        member({
          name: "getInstance",
          jvmDescriptor: "(Ljava/lang/String;)Lcom/x/Project;",
          parameters: [
            {
              name: "default",
              type: "java.lang.String",
              isNullable: true
            }
          ],
          returnType: "com.x.Project",
          isStatic: true
        })
      ]
    },
    {
      name: "com.x.File",
      kind: "class",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: [
        member({
          name: "<init>",
          jvmDescriptor: "(Ljava/lang/String;)V",
          returnType: "void",
          parameters: [
            {
              name: "path",
              type: "java.lang.String"
            }
          ]
        })
      ]
    },
    {
      name: "com.x.Mode",
      kind: "enum",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: []
    },
    {
      name: "com.x.OpenListener",
      kind: "interface",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: [
        member({
          name: "opened",
          jvmDescriptor: "(Lcom/x/Project;Lcom/x/File;)V",
          parameters: [
            {
              name: "project",
              type: "com.x.Project"
            },
            {
              name: "file",
              type: "com.x.File"
            }
          ],
          returnType: "void"
        })
      ]
    },
    {
      name: "com.x.Base",
      kind: "interface",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: [
        member({
          name: "target",
          jvmDescriptor: "()Lcom/x/Base;",
          returnType: "com.x.Base"
        })
      ]
    },
    {
      name: "com.x.Child",
      kind: "interface",
      superTypes: ["com.x.Base"],
      apiStatus: [],
      isKotlin: false,
      members: [
        member({
          name: "target",
          jvmDescriptor: "()Lcom/x/Child;",
          returnType: "com.x.Child"
        })
      ]
    },
    {
      name: "com.x.Hidden",
      kind: "class",
      superTypes: [],
      apiStatus: ["internal"],
      isKotlin: false,
      members: []
    },
    {
      name: "com.y.Elsewhere",
      kind: "class",
      superTypes: [],
      apiStatus: [],
      isKotlin: false,
      members: []
    }
  ]
};

test("only the selected packages are typed, with internal classes left out and enums as names", () => {
  const { files, classCount } = generateBridge({
    model: MODEL,
    selection: {
      packages: ["com.x.*"]
    }
  });
  assert.deepEqual([...files.keys()].toSorted(), [
    "com/x/Base.ts",
    "com/x/Child.ts",
    "com/x/File.ts",
    "com/x/OpenListener.ts",
    "com/x/Project.ts",
    "index.ts"
  ]);
  assert.equal(classCount, 5);
});

test("a class named exactly pulls in the supertypes it extends", () => {
  const { files } = generateBridge({
    model: MODEL,
    selection: {
      classes: ["com.x.Child"]
    }
  });
  assert.deepEqual([...files.keys()].toSorted(), ["com/x/Base.ts", "com/x/Child.ts", "index.ts"]);
});

for (const file of ["com/x/Project.ts", "com/x/OpenListener.ts", "com/x/File.ts", "com/x/Child.ts", "index.ts"]) {
  test(`the module ${file} is what the golden file says`, () => {
    const { files } = generateBridge({
      model: MODEL,
      selection: {
        packages: ["com.x.*"]
      }
    });
    const golden = new URL(`${file.replaceAll("/", "_")}.txt`, GOLDEN);
    const actual = files.get(file);
    if (process.env["UPDATE_GOLDEN"] !== undefined) {
      mkdirSync(GOLDEN, { recursive: true });
      writeFileSync(golden, actual ?? "");
    }

    assert.equal(actual, readFileSync(golden, "utf8"));
  });
}

test("a signature gives its parameters, its generics and its result, and skips type variables", () => {
  const sig = parseMethodSignature("<T:Ljava/lang/Object;>(Ljava/util/Map<Ljava/lang/String;TT;>;[IZ)Lcom/x/Y$Z<*>;");
  assert.equal(sig.parameters.length, 3);
  assert.deepEqual(sig.parameters[0], {
    kind: "class",
    name: "java.util.Map",
    args: [
      {
        kind: "class",
        name: "java.lang.String",
        args: []
      },
      { kind: "unknown" }
    ]
  });
  assert.deepEqual(sig.parameters[1], {
    kind: "array",
    element: {
      kind: "primitive",
      name: "int"
    }
  });
  assert.deepEqual(sig.result, {
    kind: "class",
    name: "com.x.Y$Z",
    args: [{ kind: "unknown" }]
  });
});

test("typings written into a project import each other relatively and the package's own typings through its exports", () => {
  const external = selectClasses({
    model: MODEL,
    selection: {
      classes: ["com.x.File"]
    }
  });
  const { files } = generateBridge({
    model: MODEL,
    selection: {
      classes: ["com.x.Project"]
    },
    style: PROJECT_STYLE,
    external
  });
  const project = files.get("com/x/Project.ts") ?? "";
  assert.match(project, /import type \{ JavaObject \} from "intellij-svelte\/bridge";/u);
  assert.match(project, /import \{ javaClass \} from "intellij-svelte\/bridge";/u);
  assert.match(project, /import type \{ File \} from "intellij-svelte\/bridge\/types\/com\/x\/File\.js";/u);
  const own = generateBridge({
    model: MODEL,
    selection: {
      classes: ["com.x.OpenListener", "com.x.Project", "com.x.File"]
    },
    style: PROJECT_STYLE
  }).files.get("com/x/OpenListener.ts");
  assert.match(own ?? "", /import type \{ Project \} from "\.\/Project\.ts";/u);
});
