import {
  hostFeatures,
  isDarkScheme,
  onEnvironmentChange,
  setDarkScheme,
  setHostEnvironment
} from "#src/css/resolve/environment.js";
import { parseMediaQuery } from "#src/css/resolve/media.js";
import { setUILanguage } from "#src/i18n/language/ui-language.js";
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
 * The web's `MediaQueryList`, answered by the evaluator of the stylesheets' `@media` (`src/css/resolve/media.ts`): the IDE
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
    const query = parseMediaQuery(this.media);
    return (
      query.error === undefined &&
      query.value({
        ...hostFeatures(),
        isDark: isDarkScheme(),
        width: Number.NaN,
        height: Number.NaN
      })
    );
  }
}

let isListening = false;

// Every live list re-asks the evaluator when the theme or a feature of the setup changed, and says so when its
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

/** The web's `matchMedia`: `matchMedia("(prefers-color-scheme: dark)").matches` is whether the IDE theme is dark. */
export function matchMedia(query: string) {
  const list = new MediaQueryList(query);
  lists.add(new WeakRef(list));

  if (!isListening) {
    isListening = true;
    onEnvironmentChange(notifyLists);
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
