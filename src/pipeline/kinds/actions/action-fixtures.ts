import { configSchema } from "#src/entrypoints/options.js";
import { renderPluginXml } from "#src/pipeline/descriptor/plugin-xml.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { ActionGroup, GroupAnchor } from "./action-groups.ts";
import { actionKind } from "./action.ts";

export const PLUGIN_ID = "com.example.todo";
export const MANIFEST = {
  id: PLUGIN_ID,
  name: "Todo",
  vendor: {
    name: "Example"
  },
  description: "Keeps a list."
};
export const GROUPS = [
  {
    id: "todo",
    text: "Todo",
    parent: ActionGroup.EDITOR_POPUP_MENU
  },
  {
    id: "todo-more",
    text: "More",
    parent: "todo",
    isPopup: false,
    anchor: GroupAnchor.FIRST
  }
];

/**
 * The path of an action entrypoint in the fake app.
 *
 * @example
 * fileOf("greet"); // "/app/entrypoints/greet.action.ts"
 */
export function fileOf(name: string) {
  return `/app/entrypoints/${name}.action.ts`;
}

/**
 * Plans the action entrypoints given by name, each defaulting to a text and a run.
 *
 * @example
 * await planActions({ actions: { greet: {} } });
 */
export function planActions({
  actions,
  config = {}
}: {
  actions: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  config?: Readonly<Record<string, unknown>>;
}) {
  const options = new Map(
    Object.entries(actions).map(([name, action]) => [
      fileOf(name),
      {
        text: name,
        run() {},
        ...action
      }
    ])
  );
  return bindKind(actionKind).plan({
    entrypoints: Object.keys(actions).map(name => ({
      kind: actionKind.kind,
      name,
      file: fileOf(name)
    })),
    config: configSchema.parse({
      manifest: MANIFEST,
      ...config
    }),
    exportsOf: async file => ({ action: options.get(file) })
  });
}

/**
 * The plugin.xml of the planned actions.
 *
 * @example
 * await xmlOf({ actions: { greet: {} } });
 */
export async function xmlOf(parameters: Parameters<typeof planActions>[0]) {
  return renderPluginXml({
    manifest: configSchema.parse({ manifest: MANIFEST }).manifest,
    version: "1.0.0",
    plan: [await planActions(parameters)]
  });
}
