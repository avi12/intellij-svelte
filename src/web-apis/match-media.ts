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

const CHANGE_EVENT = "change";

const lists = new Set<WeakRef<MediaQueryList>>();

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
 * a window of its own, and a query the IDE cannot answer never matches.
 */
export class MediaQueryList extends EventTarget {
  readonly media: string;

  /** What `matches` was when the lists were last told, to see whether a change flips it. */
  isLastMatching: boolean;
  onchange: ((event: MediaQueryListEvent) => void) | null = null;

  constructor(media: string) {
    super();
    this.media = media;
    this.isLastMatching = this.matches;
    this.addEventListener(CHANGE_EVENT, event => event instanceof MediaQueryListEvent && this.onchange?.(event));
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
}

let isListening = false;

// Every live list asks the engine again when the theme, the setup or the engine itself changed, and says so when its
// answer changed.
function notifyLists() {
  for (const reference of lists) {
    const list = reference.deref();
    if (!list) {
      lists.delete(reference);
      continue;
    }

    const isMatching = list.matches;
    if (isMatching !== list.isLastMatching) {
      list.isLastMatching = isMatching;
      list.dispatchEvent(
        new MediaQueryListEvent({
          matches: isMatching,
          media: list.media
        })
      );
    }
  }
}

/**
 * The web's `matchMedia`: `matchMedia("(prefers-color-scheme: dark)").matches` is whether the IDE theme is dark.
 *
 * @example
 *   const isDark = matchMedia("(prefers-color-scheme: dark)").matches;
 */
export function matchMedia(query: string) {
  const list = new MediaQueryList(query);
  lists.add(new WeakRef(list));

  if (!isListening) {
    isListening = true;
    onEnvironmentChange(notifyLists);
    onAddonSwap(notifyLists);
  }

  return list;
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
