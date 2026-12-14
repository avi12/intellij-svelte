import { z } from "zod";

import type { ActionGroupId } from "#src/entrypoints/register.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles, planIcon } from "#src/pipeline/kinds/icon-resource.js";
import { filePatternsSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { imageSchema } from "#src/protocol/areas/language/document/image.js";
import type { ActionContext, ActionUpdate } from "#src/protocol/areas/ui/actions.js";
import { actionIconSchema, actionIdOf } from "#src/protocol/areas/ui/actions.js";

import { ActionGroup, resolveActionGroup } from "./action-groups.ts";
import type { PlannedGroup } from "./action-groups.ts";
import { planShortcuts, shortcutSchema } from "./shortcuts.ts";
import type { PlannedShortcut } from "./shortcuts.ts";

/** What an action runs: it is given where the user was, and may be asynchronous. */
export type ActionHandler = (context: ActionContext) => void | Promise<void>;

/** How an action looks where it is about to be drawn; nothing keeps what it had. */
export type ActionUpdater = (context: ActionContext) => ActionUpdate | void | Promise<ActionUpdate | void>;

const groupSchema = z.string().min(1);

/**
 * Where the action is available, decided by the host as the menu is drawn (no round trip to the plugin): every
 * part given must hold. `hasEditor`: an editor is the context; `hasSelection`: it has selected text;
 * `hasSelectedFiles`: a file is chosen (in a tree, or the editor's own file); `filePatterns`: the file the action runs
 * on has a name one of the globs matches. An action that is not available is hidden.
 */
const enabledWhenSchema = z.object({
  /** An editor is the context. */
  hasEditor: z.boolean().optional(),
  /** The editor has selected text. */
  hasSelection: z.boolean().optional(),
  /** A file is chosen: in a tree, or the editor's own file. */
  hasSelectedFiles: z.boolean().optional(),
  /** The file the action runs on has a name one of these globs matches. */
  filePatterns: filePatternsSchema.optional()
});

/** What an action entrypoint says about itself: where it appears and what it runs. */
const actionOptionsSchema = z.object({
  /**
   * The id the action has in the IDE, to keep the id of an earlier plugin (so a keymap entry carries over); by default
   * the plugin's id and the file's name. `commands.getAll()` lists it.
   */
  id: z
    .string()
    .regex(/^[A-Za-z][\w-]*(?:\.[\w-]+)*$/u, "an action id is dotted words, like CodeWalkthrough.NextStep")
    .optional(),
  /**
   * The title of the command, as the menu or toolbar shows it (the action's `text`).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  title: z.string().min(1),
  /**
   * The `description` of the action, shown for it in the IDE.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  description: z.string().optional(),
  /**
   * The menus (`group-id` of `add-to-group`) the command is added to. Tools menu when left out.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  menus: z.union([groupSchema, z.array(groupSchema).min(1).readonly()]).default([ActionGroup.TOOLS_MENU]),
  /** Where the action is available; decided by the host as the menu is drawn, and an unavailable action is hidden. */
  enabledWhen: enabledWhenSchema.optional(),
  /**
   * A keyboard shortcut, as Chrome's `suggested_key` writes it (`"Ctrl+Alt+T"`, or `"Ctrl+K, Ctrl+C"` for two in a
   * row; `Command` and `MacCtrl` as in `chrome.commands`), or several; they go in the default keymap unless each names
   * the `Keymap` it goes in.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  shortcut: shortcutSchema.optional(),
  /**
   * The `icon` of the action: an icon of the IDE, an `.svg`/`.png` file of the project, or a picture (`{ svg }`,
   * `{ png }`, `{ dataUri }`, `{ glyph }`, `{ text }`) the host draws at the size of an action's icon.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  icon: actionIconSchema.optional(),
  /** Whether the action shows a check mark (a toggle action); `run` gets the state as `context.isSelected`. */
  isToggle: z.boolean().default(false),
  /** What the action runs, given where the user was. */
  run: z.custom<ActionHandler>(value => typeof value === "function", "run is the function the action calls"),
  /**
   * The IDE's `AnAction.update`: asked as a menu or toolbar is about to draw the action, with where; answer
   * `{ isEnabled, isVisible, isSelected, text, icon }`. It has a moment to answer.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  update: z
    .custom<ActionUpdater>(value => typeof value === "function", "update is the function the menu asks")
    .optional()
});

/**
 * The options of a command as an entrypoint writes them; only `title` and `run` are required.
 *
 * - `menus`: where it appears: each an `ActionGroup`, or the id of one of the config's `actionGroups` (the Tools menu
 *   when left out)
 * - `enabledWhen`: `{ hasEditor, hasSelection, hasSelectedFiles, filePatterns }`, checked by the IDE as the menu is
 *   drawn; an action that does not fit the place is hidden
 * - `shortcut`: one or several, as Chrome writes them (`"Ctrl+Alt+T"`, `["Ctrl+Alt+T", "Ctrl+K, Ctrl+C"]`), or per
 *   keymap (`{ [Keymap.DEFAULT]: "Ctrl+Alt+T", [Keymap.MAC_OS]: "Command+Alt+T" }`); a keymap also keeps what it inherits
 * - `icon`: an icon of the IDE (`"AllIcons.Actions.Execute"`), an `.svg`/`.png` file relative to the project, or a
 *   picture: `{ glyph: { fontFamily, codePoint } }`, `{ text, fontFamily }`, `{ svg }`, `{ png }`, `{ dataUri }`
 * - `update`: `context => ({ isVisible, isEnabled, text, icon })`, asked as the action is about to be drawn
 * - `isToggle`: shows a check mark; `run` gets the state the click asked for as `context.isSelected`
 */
export type CommandOptions = Omit<z.input<typeof actionOptionsSchema>, "menus"> & {
  menus?: readonly ActionGroupId[];
};

/** An action as plugin.xml declares it and the bundle runs it. */
interface PlannedAction {
  readonly pluginId: string;
  readonly id: string;

  /** The entrypoint name, when the action has an `id` of its own. */
  readonly customName?: string;
  readonly text: string;
  readonly description: string | undefined;

  /** The ids, in the IDE, of the groups the action is added to. */
  readonly groupIds: readonly string[];

  /** The plugin's own groups that hold the action, outermost first; empty for a group of the IDE. */
  readonly groups: readonly PlannedGroup[];
  readonly shortcuts: readonly PlannedShortcut[];

  /** The `icon` attribute: a field of the IDE's icons, or the resource the icon file is copied to. */
  readonly icon: string | undefined;

  /** The icon file to copy, relative to the project, when the icon is a file. */
  readonly iconFile: string | undefined;

  /** The picture the host draws, when the icon is one rather than a name or a file. */
  readonly picture?: z.output<typeof imageSchema>;
  readonly isToggle: boolean;
  readonly enabledWhen?: z.infer<typeof enabledWhenSchema>;
  readonly file: string;
}

/** The host's classes an action is declared with: one that runs, one that also shows a check mark. */
export const ACTION_CLASS = hostClass("surface.HostAction");
export const TOGGLE_ACTION_CLASS = hostClass("actions.HostToggleAction");

/** The key of `intellij-svelte.properties` the host reads each action's `enabledWhen` from. */
export const ACTION_RULES_PROPERTY = "actionRules";

/** The key of `intellij-svelte.properties` the host reads the actions' picture icons from. */
export const ACTION_ICONS_PROPERTY = "actionIcons";

/** The key of `intellij-svelte.properties` listing the IDE's groups the plugin adds to, which the host checks exist. */
export const ACTION_GROUPS_PROPERTY = "actionGroups";
const EXPORT_NAME = "action";
const NAMES_FEATURE = "actionNamesFeature";
const IDS_FEATURE = "actionIdsFeature";
const UPDATES_FEATURE = "actionUpdatesFeature";
function groupElement({ id, text, parent, isPopup, anchor }: PlannedGroup) {
  return element({
    name: "group",
    attributes: {
      id,
      text,
      popup: String(isPopup)
    },
    body: element({
      name: "add-to-group",
      attributes: {
        "group-id": parent,
        anchor
      }
    })
  });
}

function actionElement({ id, text, description, groupIds, shortcuts, icon, isToggle }: PlannedAction) {
  return element({
    name: "action",
    attributes: {
      id,
      class: isToggle ? TOGGLE_ACTION_CLASS : ACTION_CLASS,
      text,
      description,
      icon
    },
    body: [
      ...groupIds.flatMap(group =>
        element({
          name: "add-to-group",
          attributes: {
            "group-id": group,
            anchor: "last"
          }
        })
      ),
      ...shortcuts.flatMap(({ keymap, first, second }) =>
        element({
          name: "keyboard-shortcut",
          attributes: {
            keymap,
            "first-keystroke": first,
            "second-keystroke": second
          }
        })
      )
    ]
  });
}

/** The ids the actions name for themselves, by entrypoint name; nothing when no action does. */
function customIdsOf(planned: readonly PlannedAction[]) {
  const ids = Object.fromEntries(
    planned.flatMap(({ customName, id }) => (customName === undefined ? [] : [[customName, id]]))
  );
  return Object.keys(ids).length === 0 ? undefined : ids;
}

// Each group once, a parent before what it holds: the IDE reads the descriptor top down.
function groupsOf(planned: readonly PlannedAction[]) {
  const groups = new Map<string, PlannedGroup>();
  for (const group of planned.flatMap(action => action.groups)) {
    if (!groups.has(group.id)) {
      groups.set(group.id, group);
    }
  }

  return groups;
}

function ideGroupsOf(planned: readonly PlannedAction[]) {
  const own = groupsOf(planned);
  const targets = [...[...own.values()].map(group => group.parent), ...planned.flatMap(action => action.groupIds)];
  return [...new Set(targets.filter(target => !own.has(target)))];
}

/** `<name>.command.ts`: something the user runs from a menu, a toolbar or a shortcut; its id is the plugin's id and its name. */
export const actionKind = {
  kind: "action",
  pattern: /^(?<name>[\w-]+)\.command$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: actionOptionsSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { id: customId, title, description, menus, shortcut, icon, isToggle, enabledWhen } = await readOptions();
    const pluginId = config.manifest.id;
    const resolved = [menus].flat().map(name =>
      resolveActionGroup({
        group: name,
        owner: file,
        config: {
          pluginId,
          actionGroups: config.actionGroups,
          externalActionGroups: config.externalActionGroups
        }
      })
    );
    return {
      pluginId,
      id:
        customId ??
        actionIdOf({
          pluginId,
          name
        }),
      ...(customId === undefined ? {} : { customName: name }),
      text: title,
      description,
      groupIds: resolved.map(({ id }) => id),
      groups: resolved.flatMap(({ chain }) => chain),
      ...(enabledWhen === undefined ? {} : { enabledWhen }),
      shortcuts: planShortcuts(shortcut),
      ...(typeof icon === "object"
        ? {
            icon: undefined,
            iconFile: undefined,
            picture: icon
          }
        : planIcon({
            icon,
            name,
            file
          })),
      isToggle,
      file
    };
  },
  pluginXml: planned => ({
    actions: [...[...groupsOf(planned).values()].flatMap(groupElement), ...planned.flatMap(actionElement)]
  }),
  entryModule: planned => ({
    imports: [
      ...planned
        .slice(0, 1)
        .map(
          () =>
            `import { ${[...(customIdsOf(planned) ? [IDS_FEATURE] : []), NAMES_FEATURE, UPDATES_FEATURE].join(", ")} } from "${PACKAGE_NAME}";`
        ),
      ...planned.map(
        (one, i) =>
          `import { ${exportOf({
            planned: one,
            fallback: EXPORT_NAME
          })} as action${i} } from ${moduleSpecifier(one.file)};`
      )
    ],
    definition: [`actions: { ${planned.map(({ id }, i) => `${JSON.stringify(id)}: action${i}.run`).join(", ")} }`],
    features: planned
      .slice(0, 1)
      .flatMap(({ pluginId }) => {
        const ids = customIdsOf(planned);
        const names = `${NAMES_FEATURE}(${JSON.stringify(pluginId)})`;
        return ids === undefined ? [names] : [names, `${IDS_FEATURE}(${JSON.stringify(ids)})`];
      })
      .concat(
        planned.length === 0
          ? []
          : `${UPDATES_FEATURE}({ ${planned.map(({ id }, i) => `${JSON.stringify(id)}: action${i}.update`).join(", ")} })`
      ),
    hotUpdates: planned.map(
      one =>
        `import.meta.hot?.accept(${moduleSpecifier(one.file)}, module => replaceActionInDevelopment({ id: ${JSON.stringify(one.id)}, run: module?.${exportOf(
          {
            planned: one,
            fallback: EXPORT_NAME
          }
        )}.run, update: module?.${exportOf({
          planned: one,
          fallback: EXPORT_NAME
        })}.update }));`
    )
  }),
  hostProperties(planned) {
    const ideGroups = ideGroupsOf(planned);
    const rules = planned.flatMap(({ id, enabledWhen }) =>
      enabledWhen === undefined
        ? []
        : {
            id,
            ...enabledWhen
          }
    );
    const pictures = planned.flatMap(({ id, picture }) =>
      picture === undefined
        ? []
        : {
            id,
            icon: picture
          }
    );
    const properties: Record<string, string> = {
      ...(ideGroups.length === 0 ? {} : { [ACTION_GROUPS_PROPERTY]: ideGroups.join(",") }),
      ...(rules.length === 0 ? {} : { [ACTION_RULES_PROPERTY]: JSON.stringify(rules) }),
      ...(pictures.length === 0 ? {} : { [ACTION_ICONS_PROPERTY]: JSON.stringify(pictures) })
    };
    return properties;
  },
  hostFiles: planned => Object.assign({}, ...planned.map(iconHostFiles))
} satisfies EntrypointKindDefinition<typeof actionOptionsSchema, PlannedAction>;
