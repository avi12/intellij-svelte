import type { IconName } from "#src/icons/generated/icon-names.js";
import type { WebViewMessageEvent, WebViewUnavailableEvent } from "#src/protocol/areas/ui/web-view.js";
import type { LinkEvent } from "#src/protocol/names/widget-events.js";

import type { IconedProps, TextProps, WidgetProps } from "./base.ts";

/** The props of `HtmlPane`: formatted text that wraps to its width. */
export interface HtmlPaneProps extends WidgetProps {
  /** The text, in the HTML Swing reads (HTML 3.2 with some CSS). Escape what you did not write yourself. */
  html: string;
  /** Called when the user clicks a link. */
  onlinkclick?(event: LinkEvent): void;
}

/** The props of `SvgImage`: a vector picture, drawn by the IDE and scaled down to the width it is given. */
export interface SvgImageProps extends WidgetProps {
  /** The SVG source. Its `width` and `height` (or `viewBox`) are the largest size it is drawn at. */
  svg: string;
  /** Plays the SVG's own animation (`<animate>`) while true; otherwise the picture is drawn still. */
  isAnimating?: boolean | undefined;
  /** What a screen reader calls the picture; required, because a picture carries meaning the user cannot read from text. */
  label: string;
}

/** The props of `Label`: text that is read, not pressed. */
export interface LabelProps extends TextProps, IconedProps {
  /** Whether the text is bold. */
  isBold?: boolean;
}

/** The props of `ProgressBar`: a known share of the work, or motion alone while the share is unknown. */
export interface ProgressBarProps extends WidgetProps {
  /** From 0 to 1. */
  value?: number;
  /** Whether it shows motion alone, for work of unknown length. */
  isIndeterminate?: boolean;
}

/** The props of `Spinner`: the IDE's spinning icon, for work of unknown length; it takes only what every component takes. */
export type SpinnerProps = WidgetProps;

/** A device of the machine a web view's page may be allowed to use. */
export type WebViewPermission = "microphone" | "camera";

/** The props of `WebView`: a web page, from `src` or from `html`, that talks to the plugin in JSON messages. */
export interface WebViewProps extends WidgetProps {
  /** An absolute path to an HTML file, a folder holding `index.html`, or an `http(s)` URL. */
  src?: string;
  /** The page itself, as HTML; its relative links are read from `assetsRoot`. */
  html?: string;
  /** The one folder local files are served from; the folder of `src` when left out. */
  assetsRoot?: string;
  /** The height of the view, in pixels the IDE scales, until the page reports its own. */
  height?: number;
  /** The view takes the height of its page, which the injected script reports as the page grows and shrinks. */
  isAutoHeight?: boolean;
  /**
   * What the page may use of the machine, as an `iframe`'s `allow` says it: `"microphone"` lets a local page call
   * `getUserMedia({ audio: true })`, `"camera"` `getUserMedia({ video: true })`, and `["microphone", "camera"]`
   * both at once. Nothing when left out, and never for an `http(s)` page. Geolocation is not offered: the IDE's browser
   * has no way to answer a page's location request, so `navigator.geolocation` stays refused.
   */
  allow?: WebViewPermission | readonly WebViewPermission[];
  /** What the page posted with `acquireVsCodeApi().postMessage(data)`. */
  onmessage?(event: WebViewMessageEvent): void;
  /**
   * Called once when the view cannot show a page, for a fallback of your own. Android Studio has no built-in browser.
   *
   * @example
   * <WebView src={page} onunavailable={({ message }) => (fallback = message)} />
   */
  onunavailable?(event: WebViewUnavailableEvent): void;
}

/** The props of `Icon`: a picture alone, from `name` (one of the IDE's) or `src` (a file's absolute path). */
export type IconProps = WidgetProps &
  (
    | {
        name: IconName;
        src?: never;
      }
    | {
        src: string;
        name?: never;
      }
  );
