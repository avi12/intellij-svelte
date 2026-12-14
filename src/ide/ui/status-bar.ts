import type { Component } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { ideLink } from "#src/ide/connection.js";
import type { StatusBarItemOptions } from "#src/pipeline/kinds/views/status-bar.js";
import type { WidgetState } from "#src/protocol/areas/ui/status-bar.js";
import { StatusBarMessageType } from "#src/protocol/areas/ui/status-bar.js";

/** What `update` may change of a widget; a part left out keeps what it had, `null` clears it. */
export type StatusBarWidgetUpdate = Omit<WidgetState, "widgetId">;

/** A status bar widget the plugin defined: its options, and `update` to change how it looks, live. */
export interface StatusBarWidget extends StatusBarItemOptions {
  /** Changes the text, tooltip, icon or visibility the user sees; the status bar redraws at once. */
  update(state: StatusBarWidgetUpdate): void;
}

type Send = (state: StatusBarWidgetUpdate) => void;

const senders = new WeakMap<StatusBarWidget, Send>();
const pending = new WeakMap<StatusBarWidget, StatusBarWidgetUpdate>();

/**
 * The widget of a `.statusbar` file, from its `defineStatusBarItem` call. Before the IDE has it, `update` keeps the
 * latest state and sends it when the widget connects.
 *
 * @param options - What the widget starts with.
 * @returns The widget, with `update`.
 */
export function createStatusBarWidget(options: StatusBarItemOptions) {
  const widget: StatusBarWidget = {
    ...options,
    update(state) {
      const send = senders.get(widget);
      if (send) {
        send(state);
        return;
      }

      pending.set(widget, {
        ...pending.get(widget),
        ...state
      });
    }
  };
  return widget;
}

/** A widget of a `.statusbar` entrypoint, by the id its file gives it, with the component its click opens (if any). */
interface WidgetBinding {
  readonly id: string;
  readonly widget: StatusBarWidget | undefined;
  readonly component?: Component;
}

/** The surface a widget's click opens its component in. */
function statusBarSurface(id: string) {
  return `statusbar:${id}`;
}

/**
 * Connects the widgets of the `.statusbar` files: sends what each starts with and what `update` says, and runs
 * `onClick`. The build lists this in the generated entry; plugin code never calls it.
 *
 * @param bindings - Each widget by id, with its component when its file is a `.statusbar.svelte`.
 * @returns The feature `runPlugin` attaches.
 */
export function statusBarWidgetsFeature(bindings: readonly WidgetBinding[]) {
  return ({ link, connected, surfaces }: Pick<PluginFeatureContext, "link" | "connected" | "surfaces">) => {
    const widgets = new Map<string, StatusBarWidget>();
    for (const { id, widget = createStatusBarWidget({}), component } of bindings) {
      widgets.set(id, widget);

      if (component) {
        surfaces.set(statusBarSurface(id), component);
      }
    }

    const stop = link.onMessage(StatusBarMessageType.STATUS_BAR_WIDGET_CLICKED, async ({ data: { widgetId } }) => {
      await connected;
      await widgets.get(widgetId)?.onClick?.();
    });
    void connected.then(() => {
      for (const [id, widget] of widgets) {
        const { text, tooltip, icon } = widget;
        const start = {
          text,
          tooltip,
          icon,
          ...pending.get(widget)
        };
        pending.delete(widget);
        senders.set(widget, state =>
          link.notify(StatusBarMessageType.UPDATE_STATUS_BAR_WIDGET, {
            widgetId: id,
            ...state
          })
        );
        link.notify(StatusBarMessageType.UPDATE_STATUS_BAR_WIDGET, {
          widgetId: id,
          ...start
        });
      }
    });
    return () => {
      stop();
      for (const widget of widgets.values()) {
        senders.delete(widget);
      }
    };
  };
}

/**
 * Shows `text` in the status bar's message slot (the left side), the way the IDE reports "Build completed";
 * an empty text clears it.
 *
 * @example
 * await setStatusBarMessage("Synced 12 todos");
 *
 * @see https://plugins.jetbrains.com/docs/intellij/status-bar-widgets.html
 * @param text - The message.
 */
export function setStatusBarMessage(text: string) {
  return ideLink().sendMessage(StatusBarMessageType.SET_STATUS_BAR_MESSAGE, { text });
}

/**
 * Shows a short hint over the active editor's caret, which goes away when the user moves on; nothing happens when no
 * editor is open.
 *
 * @example
 * await showHint("No todos in this file");
 *
 * @see https://plugins.jetbrains.com/docs/intellij/editor-basics.html
 * @param text - The hint.
 */
export function showHint(text: string) {
  return ideLink().sendMessage(StatusBarMessageType.SHOW_HINT, { text });
}
