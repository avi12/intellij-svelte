import { createSubscriber } from "svelte/reactivity";

import type { Catalogs } from "./catalog/catalog.ts";
import type { Substitutions } from "./catalog/format.ts";
import { detectLanguage } from "./language/detect.ts";
import { getUILanguage, onUILanguageChanged } from "./language/ui-language.ts";
import { defineI18n } from "./messages.ts";
import type { PredefinedMessage } from "./messages.ts";

/**
 * Names the plugin's default-locale catalog so `i18n.getMessage` is typed by it: in any `.d.ts` or module of the plugin
 * write `declare module "intellij-svelte/i18n" { interface Register { messages: typeof import("./_locales/en/messages.json") } }`.
 */
export interface Register {}

type MessageName = Register extends { messages: infer Messages }
  ? (keyof Messages & string) | PredefinedMessage
  : string;

function create(options: { catalogs: Catalogs; defaultLocale: string; extensionId?: string }) {
  return defineI18n<Catalogs, string>(options);
}

let defaultLocale = "en";
let announce = ignore;
function ignore() {}
/** Makes what reads a message in a component or an effect read it again once the catalogs are replaced. */
const readCatalogs = createSubscriber(update => {
  announce = update;
  return () => {
    announce = ignore;
  };
});
let current = create({
  catalogs: {},
  defaultLocale
});

/**
 * The plugin's `chrome.i18n`: call `configure` once with the catalogs (the generated `i18n-catalogs.ts` does), then
 * `i18n.getMessage("name")` anywhere, in Svelte or TypeScript.
 *
 * @example
 * i18n.getMessage("greeting", ["Avi"]); // "Hello, Avi"
 */
export const i18n = {
  /**
   * Installs the catalogs `getMessage` reads.
   *
   * @param options - The catalogs by locale folder and the default locale.
   */
  configure(options: { catalogs: Catalogs; defaultLocale: string; extensionId?: string }) {
    defaultLocale = options.defaultLocale;
    current = create(options);
    announce();
  },
  /**
   * The text of `name` in the developer's default locale, whatever the IDE's language: what the descriptor (`plugin.xml`)
   * holds for an id, which the IDE does not translate.
   *
   * @param name - A message name.
   * @returns The text.
   */
  getDefaultMessage(name: MessageName) {
    readCatalogs();
    return current.getMessageIn({
      name,
      locale: defaultLocale
    });
  },
  /**
   * The text of `name` in the IDE's language, as `chrome.i18n.getMessage`; empty when no catalog has it.
   *
   * @param name - A message name, or a predefined `@@` one.
   * @param substitutions - Fills `$1`..`$9`.
   * @returns The text.
   */
  getMessage(name: MessageName, substitutions?: Substitutions) {
    readCatalogs();
    return current.getMessage(name, substitutions);
  },
  getUILanguage,
  getAcceptLanguages: () => current.getAcceptLanguages(),
  detectLanguage,
  onLanguageChanged: onUILanguageChanged
};
