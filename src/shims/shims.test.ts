import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { writePlannedFiles } from "#src/manifest/files.js";

import { kotlinString } from "./kotlin.ts";
import { templateContextId } from "./language-classes.ts";
import { languagesSchema } from "./language.ts";
import { planLanguages } from "./plan.ts";

const GENERATED = "src/main/kotlin/com/avi12/intellijsvelte/generated";

function project() {
  const root = mkdtempSync(path.join(tmpdir(), "intellij-svelte-shims-"));
  writeFileSync(path.join(root, "toy.svg"), "<svg/>");
  writeFileSync(path.join(root, "toy.tmLanguage.json"), JSON.stringify({ scopeName: "source.toy" }));
  writeFileSync(path.join(root, "server.mjs"), "");
  return root;
}

function plan(languages: unknown) {
  const root = project();
  const planned = planLanguages({
    languages: languagesSchema.parse(languages),
    root
  });
  const texts = new Map(planned.files.flatMap(file => ("text" in file ? [[file.to, file.text] as const] : [])));
  return {
    ...planned,
    root,
    text: (to: string) => texts.get(to) ?? ""
  };
}

const TOY_FILE_TYPE = `package com.avi12.intellijsvelte.generated

import com.intellij.openapi.fileTypes.LanguageFileType
import com.intellij.openapi.util.IconLoader
import org.jetbrains.plugins.textmate.TextMateBackedFileType
import javax.swing.Icon

/**
 * The files of Toy, highlighted by its TextMate grammar.
 * Generated from \`languages\` in intellij-svelte.config.ts; do not edit.
 */
object ToyFileType : LanguageFileType(ToyLanguage), TextMateBackedFileType {
  override fun getName(): String = "Toy"

  override fun getDescription(): String = "Toy language"

  override fun getDefaultExtension(): String = "toy"

  override fun getIcon(): Icon = IconLoader.getIcon("/icons/languages/toy.svg", ToyFileType::class.java)
}
`;

const TOY_LANGUAGE = `package com.avi12.intellijsvelte.generated

import com.intellij.lang.Language

/**
 * The language Toy.
 * Generated from \`languages\` in intellij-svelte.config.ts; do not edit.
 */
internal object ToyLanguage : Language("Toy") {
  override fun getDisplayName(): String = "Toy language"
}
`;

const TOY_COMMENTER = `package com.avi12.intellijsvelte.generated

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lang.Commenter

/**
 * How Toy writes comments.
 * Generated from \`languages\` in intellij-svelte.config.ts; do not edit.
 */
internal class ToyCommenter :
  Commenter,
  HostExtension {
  override fun getLineCommentPrefix(): String? = "//"

  override fun getBlockCommentPrefix(): String? = null

  override fun getBlockCommentSuffix(): String? = null

  override fun getCommentedBlockCommentPrefix(): String? = null

  override fun getCommentedBlockCommentSuffix(): String? = null
}
`;

const BUNDLE_PROVIDER = `package com.avi12.intellijsvelte.generated

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.process.appPath
import org.jetbrains.plugins.textmate.api.TextMateBundleProvider
import org.jetbrains.plugins.textmate.api.TextMateBundleProvider.PluginBundle

/**
 * Where the TextMate bundles of this plugin's languages are: in its app folder, beside its jars.
 * Generated from \`languages\` in intellij-svelte.config.ts; do not edit.
 */
internal class LanguageBundleProvider :
  TextMateBundleProvider,
  HostExtension {
  override fun getBundles(): List<PluginBundle> {
    val folder = appPath()?.resolve("textmate") ?: return emptyList()
    val names: List<String> = listOf("toy")
    return names.map { name -> PluginBundle(name, folder.resolve(name)) }
  }
}
`;

const TOY_SERVER = `package com.avi12.intellijsvelte.generated

import com.avi12.intellijsvelte.process.NodeLocator
import com.avi12.intellijsvelte.process.appPath
import com.intellij.execution.configurations.GeneralCommandLine
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.platform.lsp.api.ProjectWideLspServerDescriptor

/**
 * The language server of Toy: which files it handles and how it is started.
 * Generated from \`languages\` in intellij-svelte.config.ts; do not edit.
 */
internal class ToyLspServerDescriptor(
  project: Project
) : ProjectWideLspServerDescriptor(project, "Toy language") {
  override fun isSupportedFile(file: VirtualFile): Boolean = supports(file.name)

  override fun createCommandLine(): GeneralCommandLine = GeneralCommandLine(command())

  companion object {
    private val FILE_PATTERNS = listOf(".*\\\\.toy", "Toyfile").map(::Regex)
    private val ARGUMENTS = listOf("--stdio")

    fun supports(fileName: String): Boolean = FILE_PATTERNS.any { it.matches(fileName) }

    private fun command(): List<String> {
      val node = NodeLocator.locate(NodeLocator.systemLookup()) ?: "node"
      val server = appPath()?.resolve("lsp/toy/server.mjs")?.toString().orEmpty()
      return listOf(node, server) + ARGUMENTS
    }
  }
}
`;

const TOY = {
  id: "Toy",
  displayName: "Toy language",
  fileExtensions: [".toy"],
  fileNames: ["Toyfile"],
  icon: "toy.svg",
  lineComment: "//",
  textMateGrammar: "toy.tmLanguage.json",
  lsp: {
    nodeModule: "server.mjs",
    args: ["--stdio"]
  }
};

test("a language becomes its data-only classes, formatted as the host's own code is", () => {
  const planned = plan([TOY]);
  assert.equal(planned.text(`${GENERATED}/ToyLanguage.kt`), TOY_LANGUAGE);
  assert.equal(planned.text(`${GENERATED}/ToyFileType.kt`), TOY_FILE_TYPE);
  assert.equal(planned.text(`${GENERATED}/ToyCommenter.kt`), TOY_COMMENTER);
  assert.ok(
    planned
      .text(`${GENERATED}/ToyTemplateContextType.kt`)
      .includes(
        [
          "internal class ToyTemplateContextType :",
          '  TemplateContextType("Toy language"),',
          "  HostExtension {",
          "  override fun isInContext(templateActionContext: TemplateActionContext): Boolean =",
          "    templateActionContext.file.originalFile.fileType == ToyFileType",
          "}"
        ].join("\n")
      )
  );
  const [other] = languagesSchema.parse([
    {
      ...TOY,
      id: "Toy-Lang 2"
    }
  ]);
  assert.ok(other);
  assert.equal(
    templateContextId({
      language: other
    }),
    "TOY_LANG_2"
  );
  assert.equal(planned.text(`${GENERATED}/LanguageBundleProvider.kt`), BUNDLE_PROVIDER);
  assert.equal(planned.text(`${GENERATED}/ToyLspServerDescriptor.kt`), TOY_SERVER);
  assert.match(
    planned.text(`${GENERATED}/ToyLspServerSupportProvider.kt`),
    / {2}LspServerSupportProvider,\n {2}HostExtension \{[^]*ToyLspServerDescriptor\.supports\(file\.name\)/u
  );
  assert.deepEqual(planned.bundledPlugins, ["org.jetbrains.plugins.textmate"]);
});

test("its registrations go to plugin.xml, the language server behind an optional dependency", () => {
  const planned = plan([TOY]);
  assert.deepEqual(planned.lines, [
    "<depends>org.jetbrains.plugins.textmate</depends>",
    '<depends optional="true" config-file="intellij-svelte-lsp.xml">com.intellij.modules.lsp</depends>',
    '<extensions defaultExtensionNs="com.intellij">',
    '  <fileType name="Toy" implementationClass="com.avi12.intellijsvelte.generated.ToyFileType" fieldName="INSTANCE" language="Toy" extensions="toy" fileNames="Toyfile"/>',
    '  <liveTemplateContext contextId="TOY" implementation="com.avi12.intellijsvelte.generated.ToyTemplateContextType"/>',
    '  <lang.commenter language="Toy" implementationClass="com.avi12.intellijsvelte.generated.ToyCommenter"/>',
    '  <textmate.bundleProvider implementation="com.avi12.intellijsvelte.generated.LanguageBundleProvider"/>',
    "</extensions>"
  ]);
  assert.equal(
    planned.text("src/main/resources/META-INF/intellij-svelte-lsp.xml"),
    [
      "<idea-plugin>",
      '  <extensions defaultExtensionNs="com.intellij">',
      '    <platform.lsp.serverSupportProvider implementation="com.avi12.intellijsvelte.generated.ToyLspServerSupportProvider"/>',
      "  </extensions>",
      "</idea-plugin>",
      ""
    ].join("\n")
  );
});

test("the TextMate bundle names the grammar's scope and carries comments, brackets and quotes", () => {
  const planned = plan([TOY]);
  const hostDirectory = path.join(planned.root, "host");
  writePlannedFiles({
    hostDirectory,
    files: planned.files
  });
  const bundle = path.join(hostDirectory, "app", "textmate", "toy");
  function read(file: string) {
    const parsed: unknown = JSON.parse(readFileSync(path.join(bundle, file), "utf8"));
    return parsed;
  }

  assert.deepEqual(read("package.json"), {
    name: "toy",
    displayName: "Toy language",
    version: "1.0.0",
    contributes: {
      languages: [
        {
          id: "toy",
          aliases: ["Toy language"],
          extensions: [".toy"],
          filenames: ["Toyfile"],
          configuration: "./language-configuration.json"
        }
      ],
      grammars: [
        {
          language: "toy",
          scopeName: "source.toy",
          path: "./syntaxes/toy.tmLanguage.json"
        }
      ]
    }
  });
  assert.deepEqual(read("language-configuration.json"), {
    comments: {
      lineComment: "//"
    },
    brackets: [
      ["(", ")"],
      ["[", "]"],
      ["{", "}"]
    ],
    autoClosingPairs: ["()", "[]", "{}", '""', "''"].map(([open, close]) => ({
      open,
      close
    })),
    surroundingPairs: ["()", "[]", "{}", '""', "''"].map(pair => pair.split(""))
  });
  assert.deepEqual(read("syntaxes/toy.tmLanguage.json"), { scopeName: "source.toy" });
  assert.equal(readFileSync(path.join(hostDirectory, "app", "lsp", "toy", "server.mjs"), "utf8"), "");
  assert.equal(
    readFileSync(path.join(hostDirectory, "src", "main", "resources", "icons", "languages", "toy.svg"), "utf8"),
    "<svg/>"
  );
});

test("a language of an id and an extension alone works: a grammar is made from its comments and quotes", () => {
  const planned = plan([
    {
      id: "Mini",
      fileExtensions: ["mini"],
      blockComment: ["(*", "*)"]
    }
  ]);
  const grammar: unknown = JSON.parse(planned.text("app/textmate/mini/syntaxes/mini.tmLanguage.json"));
  assert.deepEqual(grammar, {
    name: "Mini",
    scopeName: "source.mini",
    patterns: [
      {
        name: "comment.block.mini",
        begin: String.raw`\(\*`,
        end: String.raw`\*\)`
      },
      ...['"', "'"].map(quote => ({
        name: "string.quoted.mini",
        begin: quote,
        end: quote,
        patterns: [
          {
            name: "constant.character.escape.mini",
            match: String.raw`\\.`
          }
        ]
      }))
    ]
  });
  assert.match(planned.text(`${GENERATED}/MiniFileType.kt`), /override fun getIcon\(\): Icon\? = null/u);
  assert.deepEqual(
    plan([
      {
        id: "Bare",
        fileExtensions: ["bare"]
      }
    ]).lines.length,
    6
  );
});

test("ids that give the same class names stop the build, naming both", () => {
  assert.throws(
    () =>
      plan([
        {
          id: "my-lang",
          fileExtensions: ["a"]
        },
        {
          id: "My Lang",
          fileExtensions: ["b"]
        }
      ]),
    /languages: the ids "my-lang" and "My Lang" both give the generated classes the prefix MyLang; rename one/u
  );
});

test("a grammar or a server that is not there is an error naming the language and the key", () => {
  assert.throws(
    () =>
      plan([
        {
          id: "Toy",
          fileExtensions: ["toy"],
          textMateGrammar: "nowhere.json"
        }
      ]),
    /languages \("Toy"\)\.textMateGrammar: .*nowhere\.json does not exist/u
  );
  assert.throws(
    () =>
      plan([
        {
          id: "Toy",
          fileExtensions: ["toy"],
          lsp: {
            nodeModule: "nowhere.mjs"
          }
        }
      ]),
    /languages \("Toy"\)\.lsp\.nodeModule: .*nowhere\.mjs does not exist/u
  );
});

test("no language adds nothing", () => {
  assert.deepEqual(plan([]).files, []);
  assert.deepEqual(plan([]).lines, []);
});

test("a Kotlin literal escapes what would end or open it", () => {
  assert.equal(kotlinString('a"b\\c$d\ne\u0001'), String.raw`"a\"b\\c\$d\ne\u0001"`);
});
