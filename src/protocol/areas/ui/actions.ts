import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { imageSchema } from "#src/protocol/areas/language/document/image.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** Actions: the host sends `actionPerformed` and `updateAction`; the app sends the others. */
export const ActionsMessageType = {
  ACTION_PERFORMED: "actionPerformed",
  SET_ACTION_STATE: "setActionState",
  RUN_ACTION: "runAction",
  SET_ACTION_UPDATERS: "setActionUpdaters",
  UPDATE_ACTION: "updateAction"
} as const;

/**
 * The places of the IDE an action runs from, as `ActionPlaces` of the IntelliJ Platform names them: what
 * `context.place` holds. The IDE and other plugins add places of their own, so `place` is any text.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const ActionPlace = {
  /** A place nobody named. */
  UNKNOWN: "unknown",
  /** A toolbar that names no place of its own. */
  TOOLBAR: "toolbar",
  /** A popup that names no place of its own. */
  POPUP: "popup",
  /** The action's keyboard shortcut. */
  KEYBOARD_SHORTCUT: "keyboard shortcut",
  /** The action's mouse shortcut. */
  MOUSE_SHORTCUT: "mouse shortcut",
  /** The main menu. */
  MAIN_MENU: "MainMenu",
  /** The main toolbar. */
  MAIN_TOOLBAR: "MainToolbar",
  /** The editor's context menu. */
  EDITOR_POPUP: "EditorPopup",
  /** The toolbar of an editor. */
  EDITOR_TOOLBAR: "EditorToolbar",
  /** The toolbar that floats over the editor's selection. */
  EDITOR_FLOATING_TOOLBAR: "EditorFloatingToolbar",
  /** The context menu of an editor tab. */
  EDITOR_TAB_POPUP: "EditorTabPopup",
  /** An editor tab. */
  EDITOR_TAB: "EditorTab",
  /** An icon in the editor's gutter. */
  EDITOR_GUTTER: "ICON_NAVIGATION",
  /** The context menu of an icon in the editor's gutter. */
  EDITOR_GUTTER_POPUP: "ICON_NAVIGATION_SECONDARY_BUTTON",
  /** An inlay in the editor. */
  EDITOR_INLAY: "EditorInlay",
  /** The context menu of the Project view. */
  PROJECT_VIEW_POPUP: "ProjectViewPopup",
  /** The toolbar of the Project view. */
  PROJECT_VIEW_TOOLBAR: "ProjectViewToolbar",
  /** The title bar of a tool window. */
  TOOLWINDOW_TITLE: "ToolwindowTitle",
  /** The context menu of a tool window. */
  TOOLWINDOW_POPUP: "ToolwindowPopup",
  /** The content of a tool window. */
  TOOLWINDOW_CONTENT: "ToolwindowContent",
  /** The status bar. */
  STATUS_BAR_PLACE: "StatusBarPlace",
  /** Find Action and Search Everywhere. */
  ACTION_SEARCH: "GoToAction",
  /** The context menu of the navigation bar. */
  NAVIGATION_BAR_POPUP: "NavBar",
  /** The toolbar of the navigation bar. */
  NAVIGATION_BAR_TOOLBAR: "NavBarToolbar",
  /** The welcome screen. */
  WELCOME_SCREEN: "WelcomeScreen",
  /** The context menu of the Structure view. */
  STRUCTURE_VIEW_POPUP: "StructureViewPopup",
  /** The context menu of the Commit view. */
  CHANGES_VIEW_POPUP: "ChangesViewPopup",
  /** The context menu of the Find tool window's usages. */
  USAGE_VIEW_POPUP: "UsageViewPopup",
  /** The context menu of the Bookmarks tool window. */
  BOOKMARKS_VIEW_POPUP: "BookmarksPopup"
} as const;

/** One of `ActionPlace`'s values. */
export type ActionPlace = (typeof ActionPlace)[keyof typeof ActionPlace];

const actionIdSchema = z.string().min(1);

/**
 * The icon of an action: a name or path (an `AllIcons.` name, or an image file) or any picture the framework draws.
 * The one schema an action's `icon` option, its `update` and `action.setIcon` share.
 */
export const actionIconSchema = z.union([z.string().min(1), imageSchema]);

/** An action's icon as a plugin writes it: `"AllIcons.Actions.Refresh"`, `"icons/sync.svg"`, `{ glyph: ... }`. */
export type ActionIcon = z.input<typeof actionIconSchema>;

/** Where the user was when an action ran; a part the place does not have is `null` (or empty, for the list). */
const actionContextSchema = z.object({
  path: z.string().nullable(),
  selectedPaths: z.array(z.string()),
  selectionStart: nonNegativeSchema.nullable(),
  selectionEnd: nonNegativeSchema.nullable(),
  /** Where the action ran from: an `ActionPlace`, or a place another plugin names. */
  place: z.string().nullable(),
  isSelected: z.boolean().nullable()
});

/** An action the user ran from a menu, a toolbar or a shortcut. */
const actionPerformedSchema = z.object({
  actionId: actionIdSchema,
  context: actionContextSchema
});

/** How an action looks from now on; a part left out keeps what it had. */
const actionStateSchema = z.object({
  actionId: actionIdSchema,
  isEnabled: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  isSelected: z.boolean().optional(),
  text: z.string().min(1).optional(),
  /**
   * An `AllIcons` name, the absolute path of an image file, or a picture (`{ svg }`, `{ png }`, `{ dataUri }`,
   * `{ glyph }`, `{ text }`) drawn at the size of an action's icon.
   */
  icon: actionIconSchema.optional()
});

/** What an action's `update` answers: how it looks where the IDE is about to draw it. */
const actionUpdateSchema = actionStateSchema.omit({ actionId: true });

/** The actions that have an `update` of their own, which the host asks before drawing them. */
const actionUpdatersSchema = z.object({ actionIds: z.array(actionIdSchema) });

/** Any action of the IDE, by its id. */
const runActionSchema = z.object({ actionId: actionIdSchema });

/**
 * What `run` of an action is given: the file the action was invoked on (the editor's, or the one picked in a tree),
 * every file selected with it, the editor's selection as offsets, the place the IDE names (`ActionPlace.EDITOR_POPUP`,
 * `ActionPlace.MAIN_MENU`), and for a toggle the state the click asked for.
 */
export type ActionContext = z.infer<typeof actionContextSchema>;
/** The payload naming the action the user ran, by its manifest id, with where it ran. */
type ActionPerformed = z.infer<typeof actionPerformedSchema>;
/** The payload that changes how one of the plugin's actions is presented. */
export type ActionState = z.input<typeof actionStateSchema>;
/** What an action's `update` returns; a part left out keeps what it had. */
export type ActionUpdate = z.input<typeof actionUpdateSchema>;
/** The payload naming the actions that have an `update`. */
type ActionUpdaters = z.infer<typeof actionUpdatersSchema>;
/** The payload naming an action of the IDE to run. */
type RunAction = z.infer<typeof runActionSchema>;

/**
 * The id an action or a group of a plugin has in `plugin.xml`: the build writes it and the app names it through this
 * one function.
 *
 * @param options - The plugin's id and the name of the entrypoint (or of the group in the config).
 * @returns The id.
 */
export function actionIdOf<Name extends string>({ pluginId, name }: { pluginId: string; name: Name }) {
  const id: `${string}.${Name}` = `${pluginId}.${name}`;
  return id;
}

/** What each message of this area carries and what answering it returns. */
export interface ActionsProtocolMap {
  [ActionsMessageType.ACTION_PERFORMED]: ProtocolWithReturn<ActionPerformed, void>;
  [ActionsMessageType.SET_ACTION_STATE]: ProtocolWithReturn<ActionState, void>;
  [ActionsMessageType.RUN_ACTION]: ProtocolWithReturn<RunAction, void>;
  [ActionsMessageType.SET_ACTION_UPDATERS]: ProtocolWithReturn<ActionUpdaters, void>;
  [ActionsMessageType.UPDATE_ACTION]: ProtocolWithReturn<ActionPerformed, ActionUpdate>;
}

export const ACTIONS_SCHEMAS = {
  [ActionsMessageType.ACTION_PERFORMED]: {
    data: actionPerformedSchema,
    returns: nothingSchema
  },
  [ActionsMessageType.SET_ACTION_STATE]: {
    data: actionStateSchema,
    returns: nothingSchema
  },
  [ActionsMessageType.RUN_ACTION]: {
    data: runActionSchema,
    returns: nothingSchema
  },
  [ActionsMessageType.SET_ACTION_UPDATERS]: {
    data: actionUpdatersSchema,
    returns: nothingSchema
  },
  [ActionsMessageType.UPDATE_ACTION]: {
    data: actionPerformedSchema,
    returns: actionUpdateSchema
  }
} as const satisfies Record<keyof ActionsProtocolMap, MessageSchemas>;
