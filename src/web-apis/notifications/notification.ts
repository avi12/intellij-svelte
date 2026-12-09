import { ideLink } from "#src/ide/connection.js";
import { readIconSource } from "#src/ide/ui/icon-source.js";
import type { IconSource } from "#src/protocol/areas/language/document/language-document.js";
import { NotificationType } from "#src/protocol/areas/ui/notifications.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { trackNotification, untrackNotification } from "./notification-registry.ts";

const GRANTED = "granted";
const CLICK_EVENT = "click";
const CLOSE_EVENT = "close";
const SHOW_EVENT = "show";
const ERROR_EVENT = "error";

let nextNotificationId = 0;

/** A button on a notification, as the web's `NotificationAction`: `action` names it, `title` is its label. */
export interface NotificationAction {
  /** The name `onclick` hears when the button is pressed. */
  readonly action: string;
  /** The label of the button. The SDK says anything beyond two actions gets hidden in a More menu. */
  readonly title: string;
}

/**
 * The web's `NotificationOptions`, with what the IDE adds: `type` picks the
 * icon (information, warning, error) and `actions` are available on any
 * notification, not only a service worker's. `icon` replaces the type's icon:
 * a field of the IDE's icons (`"AllIcons.General.Information"`) or an `.svg` or
 * `.png` file of `public/`. `requireInteraction` keeps the balloon until it is
 * dismissed (the IDE's sticky balloon).
 *
 * @see https://plugins.jetbrains.com/docs/intellij/notifications.html
 */
export interface NotificationOptions {
  /** The text of the balloon, under the title. */
  readonly body?: string;
  /** The web's `tag`: showing a notification closes the older one that has the same tag. */
  readonly tag?: string;
  /** Anything the page wants back on the notification's events. */
  readonly data?: unknown;
  /** Whether the balloon stays until dismissed (the platform's sticky balloon) instead of going away on its own. */
  readonly requireInteraction?: boolean;
  /**
   * What severity the notification has: `information`, `warning` or `error`.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/notification-balloons.html
   */
  readonly type?: NotificationType;
  /** The buttons of the notification, most important first. */
  readonly actions?: readonly NotificationAction[];
  /** The icon in place of the type's: `"AllIcons.General.Information"`, or an `.svg` or `.png` file of `public/`. */
  readonly icon?: string;
}

/** The `click` event of a notification; `action` is the pressed action's name, as in `notificationclick`. */
export class NotificationClickEvent extends Event {
  readonly action: string;

  constructor(action: string) {
    super(CLICK_EVENT);
    this.action = action;
  }
}

/**
 * The web's `Notification`, shown as an IDE balloon: `new Notification(title,
 * { body })` shows it, `close()` dismisses it, and `onclick` / `onclose` (or
 * `addEventListener`) hear of an action being pressed and of it going away.
 * Permission is always granted: the IDE's own notification settings govern
 * what the user sees.
 *
 * @example
 *   new Notification("Build finished", { body: "3 warnings" });
 */
export class Notification extends EventTarget {
  static readonly permission = GRANTED;

  readonly title: string;
  readonly body: string;
  readonly tag: string;
  readonly data: unknown;
  readonly requireInteraction: boolean;
  readonly actions: readonly NotificationAction[];
  readonly icon: string;
  onclick: ((event: NotificationClickEvent) => void) | null = null;
  onclose: ((event: Event) => void) | null = null;
  onshow: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  private readonly notificationId: number;
  private readonly wireIcon: IconSource | undefined;

  // Positional, as the web's constructor is, so code written for a browser runs unchanged.
  constructor(title: string, options: NotificationOptions = {}) {
    super();
    const {
      body = "",
      tag = "",
      data = null,
      requireInteraction: isSticky = false,
      type = NotificationType.INFORMATION,
      actions = [],
      icon = ""
    } = options;
    this.title = title;
    this.body = body;
    this.tag = tag;
    this.data = data;
    this.requireInteraction = isSticky;
    this.actions = actions;
    this.icon = icon;
    // Read now, so a missing or wrong file throws where the notification is made, with the fix in the message.
    this.wireIcon = icon === "" ? undefined : readIconSource(icon);
    this.notificationId = nextNotificationId;
    nextNotificationId += 1;
    this.addEventListener(CLICK_EVENT, event => event instanceof NotificationClickEvent && this.onclick?.(event));
    this.addEventListener(CLOSE_EVENT, event => this.onclose?.(event));
    this.addEventListener(SHOW_EVENT, event => this.onshow?.(event));
    this.addEventListener(ERROR_EVENT, event => this.onerror?.(event));
    trackNotification({
      notificationId: this.notificationId,
      tag,
      close: () => this.close(),
      onAction: iAction => this.dispatchEvent(new NotificationClickEvent(actions[iAction]?.action ?? "")),
      onClose: () => this.dispatchEvent(new Event(CLOSE_EVENT))
    });
    void this.show({
      type,
      isSticky
    });
  }

  static requestPermission() {
    return Promise.resolve(GRANTED);
  }

  close() {
    ideLink().notify(MessageType.CLOSE_NOTIFICATION, { notificationId: this.notificationId });
  }

  private async show({ type, isSticky }: { type: NotificationType; isSticky: boolean }) {
    try {
      await ideLink().sendMessage(MessageType.NOTIFY, {
        notificationId: this.notificationId,
        title: this.title,
        content: this.body,
        type,
        isSticky,
        actions: this.actions.map(({ title }) => title),
        ...(this.wireIcon === undefined ? {} : { icon: this.wireIcon })
      });
      this.dispatchEvent(new Event(SHOW_EVENT));
    } catch {
      untrackNotification(this.notificationId);
      this.dispatchEvent(new Event(ERROR_EVENT));
    }
  }
}
