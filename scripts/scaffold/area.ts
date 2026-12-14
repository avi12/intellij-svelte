// A new area: its protocol file, Node function and Kotlin handlers, each with one message to rename, and its line in
// every aggregator.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { create, insert } from "./edit.ts";
import type { Spellings } from "./names.ts";
import { assertKnownSubfolder, placeIn } from "./place.ts";

const KOTLIN = "host/src/main/kotlin/com/avi12/intellijsvelte";
const PROTOCOL = "src/protocol";
/** The areas of `areas/web` keep their wire names and host packages apart. */
const WEB_GROUP = "web";
const VERSION = /(PROTOCOL_VERSION(?:: Int get\(\))? = )(\d+)/u;

interface Area {
  root: string;
  group: string;
  /** The subfolder of the group's folders the new files go into (`--group`). */
  subfolder?: string | undefined;
  names: Spellings;
}

/** Where the area's protocol file and its Node function go, so the aggregators can name the protocol file. */
function placements({ root, group, subfolder }: Area) {
  return {
    protocol: placeIn({
      root,
      base: `${PROTOCOL}/areas`,
      group,
      subfolder
    }),
    ide: placeIn({
      root,
      base: "src/ide",
      group,
      subfolder
    })
  };
}

function createSources(area: Area) {
  const { root, names } = area;
  const { kebab, pascal, camel, snake } = names;
  const { protocol, ide } = placements(area);
  create({
    root,
    file: `${PROTOCOL}/areas/${protocol}/${kebab}.ts`,
    text: `import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** The messages of ${kebab}. */
export const ${pascal}MessageType = {
  ${snake}: "${camel}"
} as const;

/** What each message of this area carries and what answering it returns. */
export interface ${pascal}ProtocolMap {
  [${pascal}MessageType.${snake}]: ProtocolWithReturn<void, void>;
}

export const ${snake}_SCHEMAS = {
  [${pascal}MessageType.${snake}]: {
    data: nothingSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof ${pascal}ProtocolMap, MessageSchemas>;
`
  });
  create({
    root,
    file: `src/ide/${ide}/${kebab}.ts`,
    text: `import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Asks the IDE for ${kebab}.
 *
 * @example
 * await ${camel}();
 */
export function ${camel}() {
  return ideLink().sendMessage(MessageType.${snake});
}
`
  });
}

function addToAggregators(area: Area) {
  const { root, names } = area;
  const { kebab, pascal, snake } = names;
  const specifier = `areas/${placements(area).protocol}/${kebab}`;
  insert({
    root,
    file: `${PROTOCOL}/names/message-type.ts`,
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import { ${pascal}MessageType } from "#src/protocol/${specifier}.js";\nimport `
      },
      {
        anchor: /(export const MessageType = \{[^}]*?)\n\} as const/u,
        replacement: `$1,\n  ...${pascal}MessageType\n} as const`
      }
    ]
  });
  insert({
    root,
    file: `${PROTOCOL}/protocol-map.ts`,
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import type { ${pascal}ProtocolMap } from "./${specifier}.ts";\nimport `
      },
      {
        anchor: /( {2}extends\n)/u,
        replacement: `$1    ${pascal}ProtocolMap,\n`
      }
    ]
  });
  insert({
    root,
    file: `${PROTOCOL}/schemas/schemas.ts`,
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import { ${snake}_SCHEMAS } from "#src/protocol/${specifier}.js";\nimport `
      },
      {
        anchor: /\n\} as const satisfies/u,
        replacement: `,\n  ...${snake}_SCHEMAS\n} as const satisfies`
      }
    ]
  });
}

function addHost({ root, group, names }: Area) {
  const { kebab, pascal, camel, snake, joined } = names;
  const isWeb = group === WEB_GROUP;
  const packageName = isWeb ? `web.${joined}` : joined;
  const wire = isWeb ? `${pascal}Message` : "MessageType";
  const wireImport = isWeb ? `wire.web.${wire}` : `wire.${wire}`;
  create({
    root,
    file: `${KOTLIN}/${packageName.replace(".", "/")}/${pascal}Handlers.kt`,
    text: `package com.avi12.intellijsvelte.${packageName}

import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.${wireImport}

internal fun ${camel}Handlers(): Map<String, IdeHandler> = mapOf(${wire}.${snake} to { JsonNull })
`
  });

  // The Kotlin message name is generated from the TS area by bun run gen:wire
  if (isWeb) {
    create({
      root,
      file: `${KOTLIN}/wire/web/${pascal}Field.kt`,
      text: `package com.avi12.intellijsvelte.wire.web

/** The member names of the messages of ${kebab} that \`Field\` does not already have. */
internal object ${pascal}Field {
  // One constant per member name.
}
`
    });
  }

  const handlers = `${KOTLIN}/ide/IdeHandlers.kt`;
  insert({
    root,
    file: handlers,
    insertions: [
      {
        anchor: /^import /mu,
        replacement: `import com.avi12.intellijsvelte.${packageName}.${camel}Handlers\nimport `
      },
      {
        anchor: /\n {2}\)\.fold/u,
        replacement: `,\n    ${camel}Handlers()\n  ).fold`
      }
    ]
  });
  sortImports(path.join(root, handlers));
}

/** ktlint wants a file's imports in order. */
function sortImports(file: string) {
  const text = readFileSync(file, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(eol);
  const imports = lines.filter(line => line.startsWith("import ")).toSorted();
  let next = 0;
  const sorted = lines.map(line => (line.startsWith("import ") ? imports[next++] : line));
  writeFileSync(file, sorted.join(eol));
}

/** A new message changes the wire, so both ends move to the next version. */
function bumpVersion(root: string) {
  for (const file of [`${PROTOCOL}/names/message-type.ts`, `${KOTLIN}/wire/MessageType.kt`]) {
    const version = VERSION.exec(readFileSync(path.join(root, file), "utf8"))?.[2];
    insert({
      root,
      file,
      insertions: [
        {
          anchor: VERSION,
          replacement: `$1${Number(version) + 1}`
        }
      ]
    });
  }
}

export function scaffoldArea(area: Area) {
  assertKnownSubfolder({
    root: area.root,
    places: [
      {
        base: `${PROTOCOL}/areas`,
        group: area.group
      },
      {
        base: "src/ide",
        group: area.group
      }
    ],
    subfolder: area.subfolder
  });
  createSources(area);
  addToAggregators(area);
  addHost(area);
  bumpVersion(area.root);
  return `Area "${area.names.kebab}" is wired. Left: rename its one message, export the function in src/ide/index.ts or a
subpath (a new subpath goes in scripts/api-doc/sections.ts), then bun run gen:wire and bun run build && bun run gen:api`;
}
