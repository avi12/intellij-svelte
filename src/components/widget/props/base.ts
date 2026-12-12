import type { Snippet } from "svelte";
import type { ClassValue } from "svelte/elements";

import type { IconName } from "#src/icons/generated/icon-names.js";

import type { InteractionProps } from "./interaction.ts";

/** How soon a screen reader says a live component's change. */
export type LiveMode = "assertive" | "polite";

/** What every component takes. */
export interface WidgetProps extends InteractionProps {
  /** Called when it gets the keyboard. */
  onfocus?(): void;
  /** Called when the keyboard leaves it. */
  onblur?(): void;
  /** Whether the user can use it; a disabled component is shown dimmed. */
  isEnabled?: boolean;
  /** Whether it is shown at all. */
  isVisible?: boolean;
  /** The text shown when the pointer rests on it. */
  tooltip?: string;
  /**
   * What a screen reader calls it, without its role ("Search", not "Search button"). When left out the name is the
   * component's text, its `tooltip`, its `placeholder`, or the words of its icon's name, in that order; an icon-only
   * component with none of them has no name, which `findUnnamedWidgets` reports.
   */
  label?: string;
  /** Extra words a screen reader says after the name; the `tooltip` when it says more than the name does. */
  description?: string;
  /** Makes a screen reader say the component's name as soon as it changes, without taking the focus: `"polite"` waits for the reader to finish, `"assertive"` interrupts it. */
  live?: LiveMode;
  /** What a stylesheet's `#name` selector picks it by. */
  id?: string;
  /** The classes the stylesheets' `.name` selectors pick it by: `class="row"`, or the array and object forms. */
  class?: ClassValue;
  /** Declarations for this component alone, written as in CSS: `style="flex: 1; width: 120px"`. */
  style?: string;
}

/** A component with other components inside it. */
export interface ContainerProps extends WidgetProps {
  /** What is inside it. */
  children?: Snippet;
}

/** What a component that can show an icon takes: one of the IDE's by name, or an image file by its path. */
export interface IconedProps {
  /** An icon of the IDE, named as code names it: `icon="AllIcons.Actions.Copy"`; the IDE draws its dark variant. */
  icon?: IconName;
  /** An `.svg`, `.png` or `.gif` file by absolute path or `file:` URL, like `runtime.getURL("icons/run.svg")`; a `_dark` sibling is used in dark themes. */
  iconSrc?: string;
}

/** A component whose text is its child: `<Button>Run</Button>`. */
export interface TextProps extends WidgetProps {
  /** What is inside it. */
  children?: Snippet;
}

/** What a component the user presses takes; `Link` takes exactly this. */
export interface ClickableProps extends TextProps, IconedProps {
  /** Called when the user presses it. */
  onclick?(): void;
}
