import { z } from "zod";

import { CONFIG_FILE } from "#src/pipeline/host/host-contract.js";
import { actionIdOf } from "#src/protocol/areas/ui/actions.js";

/**
 * The groups of the IDE an action or a group of the plugin can be put in without saying so in the config: the group
 * ids of `PlatformActions.xml`, as `add-to-group` names them.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const ActionGroup = {
  MAIN_MENU: "MainMenu",
  FILE_MENU: "FileMenu",
  EDIT_MENU: "EditMenu",
  VIEW_MENU: "ViewMenu",
  NAVIGATE_MENU: "GoToMenu",
  CODE_MENU: "CodeMenu",
  REFACTOR_MENU: "RefactoringMenu",
  TOOLS_MENU: "ToolsMenu",
  WINDOW_MENU: "WindowMenu",
  HELP_MENU: "HelpMenu",
  EDITOR_POPUP_MENU: "EditorPopupMenu",
  EDITOR_TAB_POPUP_MENU: "EditorTabPopupMenu",
  PROJECT_VIEW_POPUP_MENU: "ProjectViewPopupMenu",
  NEW_GROUP: "NewGroup",
  GENERATE_GROUP: "GenerateGroup",
  MAIN_TOOLBAR: "MainToolbarRight",
  MAIN_TOOLBAR_LEFT: "MainToolbarLeft",
  MAIN_TOOLBAR_CENTER: "MainToolbarCenter"
} as const;

/** One of `ActionGroup`'s values. */
export type ActionGroup = (typeof ActionGroup)[keyof typeof ActionGroup];

/**
 * Where in its parent a group of the plugin goes: the `anchor` of `add-to-group`.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const GroupAnchor = {
  /** The group is placed first in its parent. */
  FIRST: "first",
  /** The group is placed last in its parent. */
  LAST: "last"
} as const;

/** One of `GroupAnchor`'s values. */
export type GroupAnchor = (typeof GroupAnchor)[keyof typeof GroupAnchor];

/** A group of the plugin's own, from `actionGroups` in the config: a submenu (or an inline section) of its parent. */
export const actionGroupSchema = z.object({
  /**
   * The `id` of the group.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  id: z.string().regex(/^[\w-]+$/u, "a group id is one word, like todo-menu"),
  /**
   * The `text` of the group, as the menu shows it.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  text: z.string().min(1),
  /**
   * The `group-id` of the group this one is added to: an `ActionGroup`, or any other group's id (Tools menu when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  parent: z.union([z.enum(ActionGroup), z.string().min(1)]).default(ActionGroup.TOOLS_MENU),
  /**
   * The `popup` attribute: the group is a submenu rather than an inline section.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  isPopup: z.boolean().default(true),
  /**
   * Where in `parent` the group goes (`last` when left out).
   *
   * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
   */
  anchor: z.enum(GroupAnchor).default(GroupAnchor.LAST)
});

/** A group of the plugin as the config writes it, before the defaults are filled in. */
export type ActionGroupOptions = z.input<typeof actionGroupSchema>;
type ResolvedActionGroup = z.infer<typeof actionGroupSchema>;

/** A group of the plugin as plugin.xml declares it: its ids are the ones the IDE knows. */
export interface PlannedGroup {
  readonly id: string;
  readonly text: string;
  readonly parent: string;
  readonly isPopup: boolean;
  readonly anchor: string;
}

/** What the config says about groups, and the plugin they belong to. */
export interface GroupsConfig {
  readonly pluginId: string;
  readonly actionGroups: readonly ResolvedActionGroup[];
  readonly externalActionGroups: readonly string[];
}

const BUILT_IN: ReadonlySet<string> = new Set(Object.values(ActionGroup));

function quoted(names: Iterable<string>) {
  return [...names].map(name => `"${name}"`).join(", ") || "none";
}

function howToFix({ actionGroups }: GroupsConfig) {
  return [
    `Use one of this plugin's groups (${quoted(actionGroups.map(({ id }) => id))}),`,
    `a built-in group (${quoted(BUILT_IN)}),`,
    `or name another group of the IDE under \`externalActionGroups\` in ${CONFIG_FILE}.`
  ].join(" ");
}

function ownGroups(config: GroupsConfig) {
  const groups = new Map<string, ResolvedActionGroup>();
  for (const group of config.actionGroups) {
    if (groups.has(group.id)) {
      throw new Error(`${CONFIG_FILE}: actionGroups lists "${group.id}" twice. Give each group its own id.`);
    }

    if (BUILT_IN.has(group.id)) {
      throw new Error(
        `${CONFIG_FILE}: the group id "${group.id}" is a built-in group of the IDE. Pick another id for the plugin's group.`
      );
    }

    groups.set(group.id, group);
  }

  return groups;
}

/**
 * Finds the group an action (or a group) sits in, and checks it exists: one of the plugin's own, a built-in one, or
 * one the config lists as external.
 *
 * @param options - The group as written, who names it (a file, for the error), and the config's groups.
 * @returns The group's id in the IDE, and the plugin's groups that must be declared for it, outermost first.
 */
export function resolveActionGroup({ group, owner, config }: { group: string; owner: string; config: GroupsConfig }) {
  const own = ownGroups(config);
  const holders: ResolvedActionGroup[] = [];
  const visited = new Set<string>();
  let name = group;
  let namedBy = owner;
  for (let declared = own.get(name); declared; declared = own.get(name)) {
    if (visited.has(name)) {
      throw new Error(
        `${CONFIG_FILE}: the group "${name}" is inside itself (${quoted(visited)}). Give one of them a parent outside the loop.`
      );
    }

    visited.add(name);
    holders.unshift(declared);
    namedBy = `${CONFIG_FILE} (parent of the group "${name}")`;
    name = declared.parent;
  }

  const isKnown = BUILT_IN.has(name) || config.externalActionGroups.includes(name);
  if (!isKnown) {
    throw new Error(`${namedBy}: there is no action group "${name}". ${howToFix(config)}`);
  }

  function idOf(groupName: string) {
    return own.has(groupName)
      ? actionIdOf({
          pluginId: config.pluginId,
          name: groupName
        })
      : groupName;
  }

  const chain: PlannedGroup[] = holders.map(({ id, text, parent, isPopup, anchor }) => ({
    id: idOf(id),
    text,
    parent: idOf(parent),
    isPopup,
    anchor
  }));
  return {
    id: idOf(group),
    chain
  };
}
