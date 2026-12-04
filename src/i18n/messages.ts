import type { CatalogEntry, Catalogs } from "./catalog/catalog.ts";
import { formatMessage } from "./catalog/format.ts";
import type { Substitutions } from "./catalog/format.ts";
import { detectLanguage } from "./language/detect.ts";
import { BidiDirection, bidiOf, localeChain, normalizeLocale } from "./language/locale.ts";
import { getUILanguage, onUILanguageChanged } from "./language/ui-language.ts";

/** The names every catalog answers, as in `chrome.i18n`. */
export const PredefinedMessage = {
  UI_LOCALE: "@@ui_locale",
  BIDI_DIR: "@@bidi_dir",
  BIDI_REVERSED_DIR: "@@bidi_reversed_dir",
  BIDI_START_EDGE: "@@bidi_start_edge",
  BIDI_END_EDGE: "@@bidi_end_edge",
  EXTENSION_ID: "@@extension_id"
} as const;

/** One of `PredefinedMessage`'s values. */
export type PredefinedMessage = (typeof PredefinedMessage)[keyof typeof PredefinedMessage];

/** What `defineI18n` takes. */
export interface I18nOptions<Catalog extends Catalogs, Default extends keyof Catalog & string> {
  /** The catalogs by locale folder name: `{ en, he, pt_BR }`, each the content of a `messages.json`. */
  readonly catalogs: Catalog;
  /** The `default_locale`: the catalog every other falls back to, and the one that types the names. */
  readonly defaultLocale: Default;
  /** What `@@extension_id` answers: the plugin's id. */
  readonly extensionId?: string;
}

function predefined({ name, locale, extensionId }: { name: string; locale: string; extensionId: string }) {
  const direction = bidiOf(locale);
  const isRtl = direction === BidiDirection.RTL;
  const answers: Record<PredefinedMessage, string> = {
    [PredefinedMessage.UI_LOCALE]: normalizeLocale(locale),
    [PredefinedMessage.BIDI_DIR]: direction,
    [PredefinedMessage.BIDI_REVERSED_DIR]: isRtl ? BidiDirection.LTR : BidiDirection.RTL,
    [PredefinedMessage.BIDI_START_EDGE]: isRtl ? "right" : "left",
    [PredefinedMessage.BIDI_END_EDGE]: isRtl ? "left" : "right",
    [PredefinedMessage.EXTENSION_ID]: extensionId
  };
  return Object.entries(answers).find(([key]) => key === name.toLowerCase())?.[1];
}

/** What `getMessageIn` takes: the name, the locale to read it in and what fills its slots. */
interface MessageRequest {
  readonly name: string;
  readonly locale: string;
  readonly substitutions?: Substitutions | undefined;
}

interface Lookup {
  readonly catalogs: Catalogs;
  readonly index: ReadonlyMap<string, ReadonlyMap<string, CatalogEntry>>;
  readonly defaultLocale: string;
  readonly extensionId: string;
}

function chainIn({ catalogs, defaultLocale, locale }: Pick<Lookup, "catalogs" | "defaultLocale"> & { locale: string }) {
  return localeChain({
    locale,
    defaultLocale
  }).filter(item => item in catalogs);
}

function lookupMessage({
  catalogs,
  index,
  defaultLocale,
  extensionId,
  name,
  locale,
  substitutions
}: Lookup & MessageRequest) {
  const special = predefined({
    name,
    locale,
    extensionId
  });
  if (special !== undefined) {
    return special;
  }

  for (const folder of chainIn({
    catalogs,
    defaultLocale,
    locale
  })) {
    const entry = index.get(folder)?.get(name.toLowerCase());
    if (entry !== undefined) {
      return formatMessage({
        entry,
        ...(substitutions !== undefined && {
          substitutions
        })
      });
    }
  }

  return "";
}

/**
 * The `chrome.i18n` of a plugin: its catalogs, with the names typed from the default locale so a wrong one fails
 * `tsrs`. The UI language follows the IDE.
 *
 * @param options - The catalogs and the default locale.
 * @returns `getMessage`, `getUILanguage`, `getAcceptLanguages`, `detectLanguage` and `onLanguageChanged`.
 * @example
 * const i18n = defineI18n({ catalogs: { en, he }, defaultLocale: "en" });
 * i18n.getMessage("greeting", "Avi"); // "Hello, Avi"
 */
export function defineI18n<const Catalog extends Catalogs, const Default extends keyof Catalog & string>({
  catalogs,
  defaultLocale,
  extensionId = ""
}: I18nOptions<Catalog, Default>) {
  const index = new Map(
    Object.entries(catalogs).map(([folder, catalog]) => [
      folder,
      new Map(Object.entries(catalog).map(([key, entry]) => [key.toLowerCase(), entry]))
    ])
  );
  const lookup = {
    catalogs,
    index,
    defaultLocale,
    extensionId
  };
  return {
    /**
     * The text of `name` in the UI language, falling back as Chrome does; empty for a name no catalog has.
     *
     * @param name - A name of the default locale, or a predefined `@@` one.
     * @param substitutions - Fills `$1`..`$9`: one string or up to nine.
     * @returns The text.
     */
    getMessage(name: (keyof Catalog[Default] & string) | PredefinedMessage, substitutions?: Substitutions) {
      return lookupMessage({
        ...lookup,
        name,
        locale: getUILanguage(),
        substitutions
      });
    },
    /**
     * The text of `name` in a given locale, for a preview or a test.
     *
     * @param options - The name, the locale and the substitutions.
     * @returns The text.
     */
    getMessageIn(options: MessageRequest) {
      return lookupMessage({
        ...lookup,
        ...options
      });
    },
    getUILanguage,
    /**
     * The languages a message may come in for the current UI: the UI language, then what it falls back to.
     *
     * @returns The tags, most specific first.
     */
    getAcceptLanguages() {
      const locale = getUILanguage();
      return [
        ...new Set([
          locale,
          ...chainIn({
            catalogs,
            defaultLocale,
            locale
          })
        ])
      ];
    },
    detectLanguage,
    onLanguageChanged: onUILanguageChanged
  };
}
