import { z } from "zod";

import { keymapShortcut } from "#src/migrations/shortcut.js";

/**
 * The keymaps of the IDE an action's shortcut can be put in, by the name `keyboard-shortcut` gives them. Every other
 * keymap inherits from `DEFAULT`. The Eclipse, NetBeans, Visual Studio and VS Code ones come with their plugins.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const Keymap = {
  DEFAULT: "$default",
  MAC_OS: "Mac OS X 10.5+",
  INTELLIJ_CLASSIC_MAC_OS: "Mac OS X",
  MACOS_SYSTEM: "macOS System Shortcuts",
  XWIN: "Default for XWin",
  GNOME: "Default for GNOME",
  KDE: "Default for KDE",
  EMACS: "Emacs",
  SUBLIME_TEXT: "Sublime Text",
  SUBLIME_TEXT_MAC_OS: "Sublime Text (Mac OS X)",
  ECLIPSE: "Eclipse",
  ECLIPSE_MAC_OS: "Eclipse (Mac OS X)",
  NETBEANS: "NetBeans 6.5",
  VISUAL_STUDIO: "Visual Studio",
  VISUAL_STUDIO_MAC_OS: "Visual Studio OSX",
  VS_CODE: "VSCode",
  VS_CODE_MAC_OS: "VSCode OSX"
} as const;

/** One of `Keymap`'s values. */
export type Keymap = (typeof Keymap)[keyof typeof Keymap];

// One keystroke, or two with a comma between them; the comma key itself is written `COMMA`.
const keystrokesSchema = z
  .string()
  .regex(/^[^,]*[^,\s][^,]*(?:,[^,]*[^,\s][^,]*)?$/u, 'a shortcut is "Ctrl+Alt+T", or "Ctrl+K, Ctrl+C"');
const listSchema = z.union([keystrokesSchema, z.array(keystrokesSchema).readonly()]);

/** An action's `shortcut`: for the default keymap, or per keymap. */
export const shortcutSchema = z.union([listSchema, z.partialRecord(z.enum(Keymap), listSchema)]);

/** The `shortcut` of an action as an entrypoint writes it. */
export type ActionShortcut = z.input<typeof shortcutSchema>;

/** One `keyboard-shortcut` of an action. */
export interface PlannedShortcut {
  readonly keymap: string;
  readonly first: string;
  readonly second: string | undefined;
}

// `Array.isArray` alone does not narrow a readonly array.
function isList(shortcut: z.infer<typeof shortcutSchema>): shortcut is z.infer<typeof listSchema> {
  return typeof shortcut === "string" || Array.isArray(shortcut);
}

/** Every `keyboard-shortcut` that `shortcut` asks for, in the keymap's form (`Ctrl+Alt+T` is `control alt T`). */
export function planShortcuts(shortcut: z.infer<typeof shortcutSchema> = []) {
  const byKeymap = isList(shortcut) ? { [Keymap.DEFAULT]: shortcut } : shortcut;
  return Object.entries(byKeymap).flatMap(([keymap, list]) =>
    [list].flat().map(keystrokes => {
      const [first = "", second] = keymapShortcut(keystrokes)
        .split(",")
        .map(keystroke => keystroke.trim());
      return {
        keymap,
        first,
        second
      };
    })
  );
}
