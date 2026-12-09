// What `splitMode` adds to a plugin for remote development: three content modules built by `host/src/split`, one for
// each side and one they share, and the extension points through which they meet the host without seeing its classes.

import { HOST_PACKAGE, hostClass } from "#src/pipeline/host/host-contract.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";

import { element } from "./xml.ts";

/** The key of `intellij-svelte.properties` that tells the host it is split, with the plugin's id (`SplitModules.kt`). */
const SPLIT_PROPERTY = "splitMode";

const SPLIT_FOLDER = "src/split";
const ROOT_CLOSE = "</idea-plugin>";

const Side = {
  SHARED: "shared",
  BACKEND: "backend",
  FRONTEND: "frontend"
} as const;

// `fleet.rpc` and the serialization library come with `intellij.platform.rpc`: both are internal modules, which the
// verifier lets no plugin name
const SHARED_MODULES = ["intellij.platform.rpc", "intellij.libraries.kotlinx.coroutines.core"];

const BIFUNCTION = "java.util.function.BiFunction";

function block({ name, attributes = {}, body }: { name: string; attributes?: Record<string, string>; body: string[] }) {
  return element({
    name,
    attributes,
    body
  });
}

function extensionPoint({ name, type }: { name: string; type: string }) {
  return element({
    name: "extensionPoint",
    attributes: {
      name,
      interface: type,
      dynamic: "true"
    }
  });
}

function extension({ name, implementation }: { name: string; implementation: string }) {
  return element({
    name,
    attributes: {
      implementation
    }
  });
}

function descriptor({ modules, body = [] }: { modules: readonly string[]; body?: string[] }) {
  const dependencies = modules.flatMap(name =>
    element({
      name: "module",
      attributes: {
        name
      }
    })
  );
  return `${block({
    name: "idea-plugin",
    body: [
      ...block({
        name: "dependencies",
        body: dependencies
      }),
      ...body
    ]
  }).join("\n")}\n`;
}

/**
 * Adds split mode to a descriptor, and says which files and host properties go with it.
 *
 * @example
 *   const split = splitMode({ pluginId: "com.example.todo", pluginXml });
 *
 * @param options - The plugin's id and the descriptor the jar gets.
 * @returns The descriptor with the modules, the host project's files and the host's properties.
 */
export function splitMode({ pluginId, pluginXml }: { pluginId: string; pluginXml: string }) {
  function moduleName(side: string) {
    return `${pluginId}.${side}`;
  }

  const lines = [
    ...block({
      name: "content",
      body: Object.values(Side).flatMap(side =>
        element({
          name: "module",
          attributes: {
            name: moduleName(side)
          }
        })
      )
    }),
    ...block({
      name: "extensionPoints",
      body: [
        ...extensionPoint({
          name: "splitServer",
          type: BIFUNCTION
        }),
        ...extensionPoint({
          name: "splitClient",
          type: BIFUNCTION
        }),
        ...extensionPoint({
          name: "splitBackend",
          type: "java.lang.Runnable"
        })
      ]
    }),
    ...block({
      name: "extensions",
      attributes: {
        defaultExtensionNs: pluginId
      },
      body: extension({
        name: "splitServer",
        implementation: hostClass("split.HostSplitServer")
      })
    })
  ];
  const descriptors = {
    [Side.SHARED]: descriptor({
      modules: SHARED_MODULES
    }),
    [Side.BACKEND]: descriptor({
      modules: [
        ...SHARED_MODULES,
        moduleName(Side.SHARED),
        "intellij.platform.backend",
        "intellij.platform.kernel.backend",
        "intellij.platform.rpc.backend"
      ],
      body: [
        ...block({
          name: "extensions",
          attributes: {
            defaultExtensionNs: "com.intellij"
          },
          body: extension({
            name: "platform.rpc.backend.remoteApiProvider",
            implementation: hostClass("split.backend.WireApiProvider")
          })
        }),
        ...block({
          name: "extensions",
          attributes: {
            defaultExtensionNs: pluginId
          },
          body: extension({
            name: "splitBackend",
            implementation: hostClass("split.backend.BackendMarker")
          })
        })
      ]
    }),
    [Side.FRONTEND]: descriptor({
      modules: [...SHARED_MODULES, moduleName(Side.SHARED), "intellij.platform.frontend"],
      body: block({
        name: "extensions",
        attributes: {
          defaultExtensionNs: pluginId
        },
        body: extension({
          name: "splitClient",
          implementation: hostClass("split.frontend.FrontendClient")
        })
      })
    })
  };
  const files: Record<string, HostFile> = {
    [`${SPLIT_FOLDER}/shared/kotlin/${HOST_PACKAGE.replaceAll(".", "/")}/split/SplitIds.kt`]: {
      content: `package ${HOST_PACKAGE}.split\n\nconst val PLUGIN_ID = "${pluginId}"\n`
    }
  };
  for (const [side, content] of Object.entries(descriptors)) {
    files[`${SPLIT_FOLDER}/descriptors/${moduleName(side)}.xml`] = {
      content
    };
  }

  const close = pluginXml.lastIndexOf(ROOT_CLOSE);
  const added = lines.map(line => `  ${line}\n`).join("");
  return {
    pluginXml: `${pluginXml.slice(0, close)}${added}${pluginXml.slice(close)}`,
    files,
    properties: {
      [SPLIT_PROPERTY]: pluginId
    }
  };
}
