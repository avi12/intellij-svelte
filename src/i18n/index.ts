// The i18n of a plugin, shaped like `chrome.i18n`: catalogs in `_locales/<locale>/messages.json`, `getMessage`,
// the UI language of the IDE, and `__MSG_name__` in what the manifest shows.

export { catalogSchema, parseCatalog } from "./catalog/catalog.ts";
export type { Catalog, Catalogs } from "./catalog/catalog.ts";
export { detectLanguage } from "./language/detect.ts";
export type { DetectedLanguage } from "./language/detect.ts";
export { formatMessage } from "./catalog/format.ts";
export type { Substitutions } from "./catalog/format.ts";
export { BidiDirection, bidiOf, localeChain, normalizeLocale } from "./language/locale.ts";
export { i18n } from "./global.ts";
export type { Register } from "./global.ts";
export { defineI18n, PredefinedMessage } from "./messages.ts";
export type { I18nOptions } from "./messages.ts";
export { getUILanguage, onUILanguageChanged, setUILanguage } from "./language/ui-language.ts";
