// Type-level proof, checked by `bun run check`: every closed set is a string-literal union, so a plain literal
// compiles (and autocompletes) without importing a const object, the const objects still do, and a wrong value fails.

import type {
  CommandOptions,
  Config,
  PanelOptions,
  SettingsPageOptions,
  ThemeOptions
} from "#src/entrypoints/index.js";
import {
  ActionGroup,
  ExtensionPointArea,
  FontStyle,
  GroupAnchor,
  NotificationGroupDisplayType,
  PanelLocation,
  SettingsParent,
  ThemeParent
} from "#src/enums.js";
import type { DiagnosticsOptions } from "#src/pipeline/kinds/language/insight/diagnostics.js";
import type { DiagnosticSeverity } from "#src/protocol/areas/language/insight/diagnostics.js";
import type { MessageIcon } from "#src/protocol/areas/ui/dialogs.js";
import type { NotificationEventKind, NotificationType } from "#src/protocol/areas/ui/notifications.js";
import type { ThemeTextAttributes } from "#src/theme/types.js";

const FILE_PATTERNS = ["*.todo"];
const MANIFEST = {
  id: "com.example.todo",
  name: "Todo",
  vendor: {
    name: "Example"
  },
  description: "Todos"
} as const;

export const toolWindowByLiteral = { location: "left" } satisfies PanelOptions;
export const toolWindowByConstant = { location: PanelLocation.BOTTOM } satisfies PanelOptions;
// @ts-expect-error not a side of the screen
export const toolWindowWrong = { location: "middle" } satisfies PanelOptions;

export const settingsByLiteral = { parent: "editor" } satisfies SettingsPageOptions;
export const settingsByConstant = { parent: SettingsParent.BUILD_TOOLS } satisfies SettingsPageOptions;
// @ts-expect-error not a section of the Settings dialog
export const settingsWrong = { parent: "elsewhere" } satisfies SettingsPageOptions;

export const actionByLiteral = {
  title: "Run",
  run: () => undefined,
  menus: ["EditorPopupMenu"]
} satisfies CommandOptions;
export const actionByConstant = {
  title: "Run",
  run: () => undefined,
  menus: [ActionGroup.TOOLS_MENU]
} satisfies CommandOptions;
export const actionWrong = {
  title: "Run",
  run: () => undefined,
  // @ts-expect-error each of `menus` is a group id: a string
  menus: [3]
} satisfies CommandOptions;

export const groupByLiteral = {
  manifest: MANIFEST,
  actionGroups: [
    {
      id: "todo",
      text: "Todo",
      anchor: "first"
    }
  ]
} satisfies Config;
export const groupByConstant = {
  manifest: MANIFEST,
  actionGroups: [
    {
      id: "todo",
      text: "Todo",
      anchor: GroupAnchor.LAST
    }
  ]
} satisfies Config;
export const groupWrong = {
  manifest: MANIFEST,
  actionGroups: [
    {
      id: "todo",
      text: "Todo",
      // @ts-expect-error not a place in the parent
      anchor: "middle"
    }
  ]
} satisfies Config;

export const diagnosticsByLiteral = {
  filePatterns: FILE_PATTERNS,
  level: "weakWarning",
  run: () => []
} satisfies DiagnosticsOptions;
export const diagnosticsWrong = {
  filePatterns: FILE_PATTERNS,
  // @ts-expect-error not an inspection level
  level: "fatal",
  run: () => []
} satisfies DiagnosticsOptions;

export const severityByLiteral = "error" satisfies DiagnosticSeverity;
// @ts-expect-error not a severity
export const severityWrong = "fatal" satisfies DiagnosticSeverity;

export const notificationByLiteral = "warning" satisfies NotificationType;
// @ts-expect-error not a notification type
export const notificationWrong = "fatal" satisfies NotificationType;

export const notificationEventByLiteral = "close" satisfies NotificationEventKind;
// @ts-expect-error not a notification event
export const notificationEventWrong = "open" satisfies NotificationEventKind;

export const iconByLiteral = "question" satisfies MessageIcon;
// @ts-expect-error not a dialog icon
export const iconWrong = "smile" satisfies MessageIcon;

export const themeByLiteral = {
  name: "Dusk",
  parent: "Islands Dark"
} satisfies ThemeOptions;
export const themeByConstant = {
  name: "Dusk",
  parent: ThemeParent.ISLANDS_DARK
} satisfies ThemeOptions;
export const themeWrong = {
  name: "Dusk",
  // @ts-expect-error not a theme of the IDE
  parent: "Solarized"
} satisfies ThemeOptions;

export const fontStyleByLiteral = { fontStyle: "bold italic" } satisfies ThemeTextAttributes<string>;
export const fontStyleByConstant = { fontStyle: FontStyle.BOLD } satisfies ThemeTextAttributes<string>;
// @ts-expect-error not a font style
export const fontStyleWrong = { fontStyle: "oblique" } satisfies ThemeTextAttributes<string>;

export const declarativeByConstant = {
  manifest: MANIFEST,
  declarative: {
    extensions: {
      "com.intellij.notificationGroup": [
        {
          id: "Todo",
          displayType: NotificationGroupDisplayType.BALLOON
        }
      ]
    },
    extensionPoints: [
      {
        name: "todoSource",
        interface: "com.example.TodoSource",
        area: ExtensionPointArea.PROJECT
      }
    ]
  }
} satisfies Config;
export const declarativeWrong = {
  manifest: MANIFEST,
  declarative: {
    extensions: {
      "com.intellij.notificationGroup": [
        {
          id: "Todo",
          // @ts-expect-error not a display type of a notification group
          displayType: "POPUP"
        }
      ]
    }
  }
} satisfies Config;
