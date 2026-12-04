import type { Snippet } from "svelte";

import type { PopupPlacement } from "#src/protocol/names/popup.js";

import type { ContainerProps, WidgetProps } from "./base.ts";

/** The props of `Tooltip`: the IDE's tooltip with your components in it. */
export interface TooltipProps extends ContainerProps {
  /** What the pointer rests on; the first component of the snippet is the one that shows the tooltip. */
  anchor: Snippet;
}

/** The props of `Popup`: the IDE's popup, beside its anchor and inside the window. */
export interface PopupProps extends WidgetProps {
  /** What the popup opens beside, usually the button that opens it. */
  anchor: Snippet;
  /** What is in the popup; its size and layout are its own CSS. */
  children?: Snippet;
  /** Whether it is open; bind it to follow the user closing it. */
  isOpen?: boolean;
  /** The side of the anchor it prefers; `"bottom"` when left out. */
  placement?: PopupPlacement;
  /** Called when the user closes it, with Escape or a press outside. */
  onclose?(): void;
}

/** The props of `Dialog`: the IDE's modal dialog around your components, shown while `isOpen`. */
export interface DialogProps extends ContainerProps {
  /** The title of the dialog window. */
  title: string;
  /** Whether it is shown; the dialog sets it to false when the user ends it, so `bind:isOpen` follows. */
  isOpen?: boolean;
  /** The text of the OK button; "OK" when left out. */
  okText?: string;
  /** The text of the Cancel button; "Cancel" when left out. */
  cancelText?: string;
  /** Why OK cannot be pressed yet, shown in the dialog; null or an empty text means the input is valid. */
  error?: string | null;
  /** Called when the user presses OK, which is only possible while there is no `error`. */
  onok?(): void;
  /** Called when the user cancels, with Cancel, Escape or the window's close button. */
  oncancel?(): void;
}
