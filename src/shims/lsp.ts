import { existsSync } from "node:fs";
import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";

import { generatedClass, generatedDoc, HOST_EXTENSION, kotlinFile, kotlinList, kotlinString } from "./kotlin.ts";
import type { NamedLanguage } from "./names.ts";

// A language server for a language, through the platform's LSP API. Only the
// commercial IDEs have that API, so its registration lives in a descriptor of
// its own behind an optional dependency: elsewhere the plugin loads without it.

/** The module an IDE has when it has the LSP API. */
const LSP_MODULE = "com.intellij.modules.lsp";
const LSP_DESCRIPTOR = "intellij-svelte-lsp.xml";
const SERVERS_FOLDER = "lsp";

/** The folder of the host project shipped servers go to, cleared before each build. */
export const LSP_FOLDER = `${HostPlace.APP}/${SERVERS_FOLDER}`;

/** A file-name pattern with `*` and `?` as a regular expression. */
function globToRegex(pattern: string) {
  return pattern
    .replaceAll(/[.+^${}()|[\]\\]/gu, String.raw`\$&`)
    .replaceAll("*", ".*")
    .replaceAll("?", ".");
}

function patternsOf({ language, extensions }: NamedLanguage) {
  return language.lsp?.filePatterns ?? [...extensions.map(extension => `*.${extension}`), ...language.fileNames];
}

function renderProvider({ className, language }: NamedLanguage) {
  return kotlinFile({
    name: `${className}LspServerSupportProvider`,
    imports: [
      HOST_EXTENSION,
      "com.intellij.openapi.project.Project",
      "com.intellij.openapi.vfs.VirtualFile",
      "com.intellij.platform.lsp.api.LspServerSupportProvider",
      "com.intellij.platform.lsp.api.LspServerSupportProvider.LspServerStarter"
    ],
    declaration: [
      ...generatedDoc(`Starts the language server of ${language.id} when one of its files opens.`),
      `internal class ${className}LspServerSupportProvider :`,
      "  LspServerSupportProvider,",
      "  HostExtension {",
      "  override fun fileOpened(",
      "    project: Project,",
      "    file: VirtualFile,",
      "    serverStarter: LspServerStarter",
      "  ) {",
      `    if (${className}LspServerDescriptor.supports(file.name)) {`,
      `      serverStarter.ensureServerStarted(${className}LspServerDescriptor(project))`,
      "    }",
      "  }",
      "}"
    ]
  });
}

function renderDescriptor(named: NamedLanguage) {
  const { className, language, displayName, slug } = named;
  const { command, nodeModule, args = [] } = language.lsp ?? {};
  // Inside the app folder: `appPath()` is the host project's in a development run, so an edited server runs at once
  const shipped = `${SERVERS_FOLDER}/${slug}/${path.basename(nodeModule ?? "")}`;
  const start =
    command === undefined
      ? [
          "    private fun command(): List<String> {",
          '      val node = NodeLocator.locate(NodeLocator.systemLookup()) ?: "node"',
          `      val server = appPath()?.resolve(${kotlinString(shipped)})?.toString().orEmpty()`,
          "      return listOf(node, server) + ARGUMENTS",
          "    }"
        ]
      : [`    private fun command(): List<String> = listOf(${kotlinString(command)}) + ARGUMENTS`];
  return kotlinFile({
    name: `${className}LspServerDescriptor`,
    imports: [
      "com.intellij.execution.configurations.GeneralCommandLine",
      "com.intellij.openapi.project.Project",
      "com.intellij.openapi.vfs.VirtualFile",
      "com.intellij.platform.lsp.api.ProjectWideLspServerDescriptor",
      ...(command === undefined ? [hostClass("process.NodeLocator"), hostClass("process.appPath")] : [])
    ],
    declaration: [
      ...generatedDoc(`The language server of ${language.id}: which files it handles and how it is started.`),
      `internal class ${className}LspServerDescriptor(`,
      "  project: Project",
      `) : ProjectWideLspServerDescriptor(project, ${kotlinString(displayName)}) {`,
      "  override fun isSupportedFile(file: VirtualFile): Boolean = supports(file.name)",
      "",
      "  override fun createCommandLine(): GeneralCommandLine = GeneralCommandLine(command())",
      "",
      "  companion object {",
      `    private val FILE_PATTERNS = ${kotlinList(patternsOf(named).map(globToRegex))}.map(::Regex)`,
      `    private val ARGUMENTS = ${args.length === 0 ? "emptyList<String>()" : kotlinList(args)}`,
      "",
      "    fun supports(fileName: String): Boolean = FILE_PATTERNS.any { it.matches(fileName) }",
      "",
      ...start,
      "  }",
      "}"
    ]
  });
}

/**
 * Plans the language servers of the languages that have one.
 *
 * @param options - Every language of the plugin, and the project folder a shipped server's path is relative to.
 * @returns The Kotlin files, the files to ship, and the child of `<idea-plugin>` that loads the registrations where
 *   the IDE has the LSP API; all empty when no language has a server. Throws when a shipped server is missing.
 */
export function planLanguageServers({ languages, root }: { languages: readonly NamedLanguage[]; root: string }) {
  const served = languages.filter(({ language }) => language.lsp !== undefined);
  if (served.length === 0) {
    return {
      kotlin: [],
      files: [],
      lines: []
    };
  }

  const shipped: PlannedFile[] = served.flatMap(named => {
    const { nodeModule } = named.language.lsp ?? {};
    if (nodeModule === undefined) {
      return [];
    }

    const from = path.resolve(root, nodeModule);
    if (!existsSync(from)) {
      throw new Error(
        `languages ("${named.language.id}").lsp.nodeModule: ${from} does not exist; give a self-contained script of the project, or \`command\` for a server that is already installed`
      );
    }

    return [
      {
        from,
        to: `${LSP_FOLDER}/${named.slug}/${path.basename(from)}`
      }
    ];
  });
  const descriptor: PlannedFile = {
    to: `${HostPlace.RESOURCES}/META-INF/${LSP_DESCRIPTOR}`,
    text: `${element({
      name: "idea-plugin",
      attributes: {},
      body: element({
        name: "extensions",
        attributes: {
          defaultExtensionNs: "com.intellij"
        },
        body: served.flatMap(({ className }) =>
          element({
            name: "platform.lsp.serverSupportProvider",
            attributes: {
              implementation: generatedClass(`${className}LspServerSupportProvider`)
            }
          })
        )
      })
    }).join("\n")}\n`
  };
  return {
    kotlin: served.flatMap(named => [renderProvider(named), renderDescriptor(named)]),
    files: [...shipped, descriptor],
    lines: element({
      name: "depends",
      attributes: {
        optional: "true",
        "config-file": LSP_DESCRIPTOR
      },
      body: LSP_MODULE
    })
  };
}
