import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { z } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import type { Config } from "#src/entrypoints/options.js";
import { renderPluginXml } from "#src/toolchain/descriptor/plugin-xml.js";
import { planResources, renderDeclarative } from "#src/toolchain/manifest.js";

import { declarativeSchema } from "./declarative.ts";
import { writePlannedFiles } from "./files.ts";
import { planDeclared } from "./plan.ts";

const MANIFEST = {
  id: "com.example.todo",
  name: "Todo",
  vendor: {
    name: "Example"
  },
  description: "Keeps a list."
};

function errorOf(config: unknown) {
  const parsed = configSchema.safeParse(config);
  return parsed.success ? "" : z.prettifyError(parsed.error);
}

test("declarative accepts a point only IntelliJ IDEA has", () => {
  assert.equal(
    declarativeSchema.safeParse({
      extensions: {
        "com.intellij.repositoryLibrary": []
      }
    }).success,
    true
  );
});

test("extensions of bean points become elements under their qualified names, in the order of the schema, escaped", () => {
  const { lines } = renderDeclarative(
    declarativeSchema.parse({
      extensions: {
        "com.intellij.notificationGroup": [
          {
            id: 'Tom & "Jerry"',
            displayType: "BALLOON",
            isLogByDefault: false,
            order: "first"
          }
        ],
        "com.intellij.experimentalFeature": [
          {
            id: "todo.fast",
            percentOfUsers: 50,
            description: "Faster <lists>"
          }
        ]
      }
    })
  );
  assert.deepEqual(lines, [
    "<extensions>",
    '  <com.intellij.experimentalFeature id="todo.fast" percentOfUsers="50">',
    "    <description>Faster &lt;lists&gt;</description>",
    "  </com.intellij.experimentalFeature>",
    '  <com.intellij.notificationGroup id="Tom &amp; &quot;Jerry&quot;" order="first" displayType="BALLOON" isLogByDefault="false"/>',
    "</extensions>"
  ]);
});

test("every other documented element of the descriptor is rendered", () => {
  const { rootAttributes, lines, files } = renderDeclarative(
    declarativeSchema.parse({
      url: "https://example.com",
      isRestartRequired: true,
      changeNotes: "<b>New</b>",
      resourceBundle: "messages.Todo",
      incompatibleWith: ["com.other"],
      productDescriptor: {
        code: "PTODO",
        releaseDate: "20260131",
        releaseVersion: "20261",
        isOptional: true
      },
      depends: [
        { plugin: "com.intellij.modules.json" },
        {
          plugin: "com.intellij.css",
          isOptional: true,
          extensions: {
            "com.intellij.registryKey": [
              {
                key: "todo.css",
                defaultValue: "true",
                description: "CSS"
              }
            ]
          }
        },
        {
          plugin: "org.jetbrains.plugins.yaml",
          isOptional: true,
          configFile: "todo-yaml.xml"
        }
      ],
      applicationListeners: [
        {
          topic: "com.intellij.ide.AppLifecycleListener",
          class: "com.example.Listener",
          activeInHeadlessMode: false
        }
      ],
      extensionPoints: [
        {
          name: "exporter",
          beanClass: "com.example.ExporterBean",
          with: [
            {
              attribute: "implementationClass",
              implements: "com.example.Exporter"
            }
          ]
        }
      ]
    })
  );
  assert.deepEqual(rootAttributes, {
    url: "https://example.com",
    "require-restart": "true"
  });
  assert.deepEqual(lines, [
    '<product-descriptor code="PTODO" release-date="20260131" release-version="20261" optional="true"/>',
    "<change-notes>&lt;b&gt;New&lt;/b&gt;</change-notes>",
    "<depends>com.intellij.modules.json</depends>",
    '<depends optional="true" config-file="com.intellij.css.xml">com.intellij.css</depends>',
    '<depends optional="true" config-file="todo-yaml.xml">org.jetbrains.plugins.yaml</depends>',
    "<incompatible-with>com.other</incompatible-with>",
    "<resource-bundle>messages.Todo</resource-bundle>",
    "<extensionPoints>",
    '  <extensionPoint name="exporter" beanClass="com.example.ExporterBean" dynamic="true">',
    '    <with attribute="implementationClass" implements="com.example.Exporter"/>',
    "  </extensionPoint>",
    "</extensionPoints>",
    "<applicationListeners>",
    '  <listener topic="com.intellij.ide.AppLifecycleListener" class="com.example.Listener" activeInHeadlessMode="false"/>',
    "</applicationListeners>"
  ]);
  assert.deepEqual(files, [
    {
      to: "src/main/resources/META-INF/com.intellij.css.xml",
      text: [
        "<idea-plugin>",
        "  <extensions>",
        '    <com.intellij.registryKey defaultValue="true" description="CSS" key="todo.css"/>',
        "  </extensions>",
        "</idea-plugin>",
        ""
      ].join("\n")
    }
  ]);
});

test("the descriptor carries the declared lines and the root attributes", () => {
  const config = configSchema.parse({
    manifest: MANIFEST,
    declarative: {
      url: "https://example.com",
      resourceBundle: "messages.Todo"
    }
  } satisfies Config);
  const xml = renderPluginXml({
    manifest: config.manifest,
    version: "1.0.0",
    plan: [],
    declared: planDeclared({
      config,
      root: "."
    })
  });
  assert.match(xml, /^<idea-plugin url="https:\/\/example.com">\n/u);
  assert.match(xml, /\n {2}<resource-bundle>messages.Todo<\/resource-bundle>\n/u);
});

test("a wrong attribute is an error that names the point, the attribute and what the point has", () => {
  const error = errorOf({
    manifest: MANIFEST,
    declarative: {
      extensions: {
        "com.intellij.themeProvider": [
          {
            id: "todo.dark",
            pth: "/themes/dark.theme.json",
            targetUi: "newest"
          }
        ]
      }
    }
  });
  assert.match(error, /"pth" is not an attribute of com\.intellij\.themeProvider; there is: .*\bpath\b/u);
  assert.match(
    error,
    /expected string, received undefined\n\s+→ at declarative\.extensions\["com\.intellij\.themeProvider"\]\[0\]\.path/u
  );
  assert.match(error, /Invalid option: expected one of .*\n\s+→ at .*\[0\]\.targetUi/u);
});

test("a point that takes a class is refused, with the points that are close", () => {
  const error = errorOf({
    manifest: MANIFEST,
    declarative: {
      extensions: {
        "com.intellij.keymap": []
      }
    }
  });
  assert.match(error, /"com\.intellij\.keymap" is not an extension point of \S+ that needs no class/u);
  assert.match(error, /there is: com\.intellij\.bundledKeymap\n/u);
});

test("what belongs to an optional dependency is refused on a required one, saying the fix", () => {
  const error = errorOf({
    manifest: MANIFEST,
    declarative: {
      depends: [
        {
          plugin: "com.intellij.css",
          configFile: "css.xml"
        }
      ]
    }
  });
  assert.match(error, /add isOptional: true\n\s+→ at declarative\.depends\[0\]/u);
});

test("resources are copied into the plugin's resources, a folder with what it holds", () => {
  const root = mkdtempSync(path.join(tmpdir(), "intellij-svelte-resources-"));
  mkdirSync(path.join(root, "themes"));
  writeFileSync(path.join(root, "themes", "dark.theme.json"), "{}");
  writeFileSync(path.join(root, "Keys.xml"), "<keymap/>");
  const files = planResources({
    resources: [
      "themes",
      {
        from: "Keys.xml",
        to: "/keymaps/Keys.xml"
      }
    ],
    root
  });
  const hostDirectory = path.join(root, "host");
  writePlannedFiles({
    hostDirectory,
    files
  });
  const resources = path.join(hostDirectory, "src", "main", "resources");
  assert.equal(readFileSync(path.join(resources, "themes", "dark.theme.json"), "utf8"), "{}");
  assert.equal(readFileSync(path.join(resources, "keymaps", "Keys.xml"), "utf8"), "<keymap/>");
});

test("a resource that is missing, leaves the resources or replaces the descriptor is an error naming its entry", () => {
  const root = mkdtempSync(path.join(tmpdir(), "intellij-svelte-resources-"));
  writeFileSync(path.join(root, "a.xml"), "<a/>");
  function plan(resources: Parameters<typeof planResources>[0]["resources"]) {
    return () =>
      planResources({
        resources,
        root
      });
  }

  assert.throws(plan(["missing.json"]), /resources\[0\]\.from: .*missing\.json does not exist/u);
  assert.throws(
    plan([
      {
        from: "a.xml",
        to: "../a.xml"
      }
    ]),
    /resources\[0\]: "\.\.\/a\.xml" is outside the plugin's resources/u
  );
  assert.throws(
    plan([
      {
        from: "a.xml",
        to: "META-INF/plugin.xml"
      }
    ]),
    /resources\[0\]: META-INF\/plugin\.xml is written by the build/u
  );
  assert.throws(
    plan([
      "a.xml",
      {
        from: "a.xml",
        to: "a.xml"
      }
    ]),
    /resources\[1\]: another resource already goes to "a\.xml"/u
  );
});
