const DEFAULT_LANGUAGE = "en";

let current = DEFAULT_LANGUAGE;
const listeners = new Set<(language: string) => void>();

/**
 * The language the IDE shows its own UI in, as a BCP 47 tag (`en-US`, `he`); `en` until the host reports it.
 *
 * @example
 *   const language = getUILanguage(); // "en-US"
 * @returns The tag.
 */
export function getUILanguage() {
  return current;
}

/**
 * Records the language the host reported and tells everyone who listens; the host calls it on connect.
 *
 * @param language - A BCP 47 tag.
 */
export function setUILanguage(language: string) {
  const next = language.replaceAll("_", "-");
  if (next === current) {
    return;
  }

  current = next;
  for (const listener of listeners) {
    listener(next);
  }
}

/**
 * Calls `listener` whenever the IDE's language changes.
 *
 * @example
 *   const stop = onUILanguageChanged(language => console.log(language));
 * @param listener - Called with the new tag.
 * @returns A function that stops listening.
 */
export function onUILanguageChanged(listener: (language: string) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
