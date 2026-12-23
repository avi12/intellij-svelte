import {
  hostReport,
  isDarkScheme,
  onEnvironmentChange,
  setDarkScheme,
  setHostEnvironment,
  warnUnknownFeature
} from "#src/css/environment.js";
import { setUILanguage } from "#src/i18n/language/ui-language.js";
import { mediaAnswerSchema, onAddonSwap, runtimeAddon } from "#src/native-addon/index.js";
import type { HostEnvironment, Theme } from "#src/protocol/areas/platform/session.js";
import { HeldEventTarget } from "#src/web-apis/event-target.js";

const CHANGE_EVENT = "change";

/** The `change` event of a media query list, as the web's `MediaQueryListEvent`. */
export class MediaQueryListEvent extends Event {
  readonly matches: boolean;
  readonly media: string;

  constructor({ matches: isMatching, media }: { matches: boolean; media: string }) {
    super(CHANGE_EVENT);
    this.matches = isMatching;
    this.media = media;
  }
}

/**
 * The web's `MediaQueryList`, answered by the style engine as the stylesheets' `@media` is: the IDE
 * theme and setup, and the desktop's pointer and screen; a feature of a surface's size (`width`) is not known to
 * a window of its own, and a query the IDE cannot answer never matches. While something listens to it, it goes on
 * telling changes even if nothing else keeps it.
 */
export class MediaQueryList extends HeldEventTarget {
  readonly media: string;

  /** What `matches` was when the listeners were last told, to see whether a change flips it. */
  #isLastMatching = false;
  #onchange: ((event: MediaQueryListEvent) => void) | null = null;

  constructor(media: string) {
    super(() => {
      this.#isLastMatching = this.matches;
      const stopEnvironment = onEnvironmentChange(() => this.#tellChange());
      const stopAddon = onAddonSwap(() => this.#tellChange());
      return () => {
        stopEnvironment();
        stopAddon();
      };
    });
    this.media = media;
  }

  get matches() {
    const report = hostReport();
    const { isMatching, unanswered } = mediaAnswerSchema.parse(
      runtimeAddon().matchMedia(this.media, isDarkScheme(), report && JSON.stringify(report))
    );
    for (const feature of unanswered) {
      warnUnknownFeature(feature);
    }

    return isMatching;
  }

  get onchange() {
    return this.#onchange;
  }

  set onchange(handler: ((event: MediaQueryListEvent) => void) | null) {
    this.#onchange = handler;
    this.setHandler({
      type: CHANGE_EVENT,
      handler:
        handler &&
        (event => {
          if (event instanceof MediaQueryListEvent) {
            handler.call(this, event);
          }
        })
    });
  }

  // The engine is asked again when the theme, the setup or the engine itself changed
  #tellChange() {
    const isMatching = this.matches;
    if (isMatching === this.#isLastMatching) {
      return;
    }

    this.#isLastMatching = isMatching;
    this.dispatchEvent(
      new MediaQueryListEvent({
        matches: isMatching,
        media: this.media
      })
    );
  }
}

/**
 * The web's `matchMedia`: `matchMedia("(prefers-color-scheme: dark)").matches` is whether the IDE theme is dark.
 *
 * @example
 *   const isDark = matchMedia("(prefers-color-scheme: dark)").matches;
 */
export function matchMedia(query: string) {
  return new MediaQueryList(query);
}

/** Records the theme the host reported and tells every live query list; `runPlugin` calls it. */
export function applyTheme({ isDark: isNowDark }: Theme) {
  setDarkScheme(isNowDark);
}

/** Records the setup the host reported (reduced motion, contrast, pointer...) and tells every live query list. */
export function applyEnvironment(environment: HostEnvironment) {
  setHostEnvironment(environment);
  setUILanguage(environment.locale);
}
