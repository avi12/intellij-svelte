/** The `@@bidi_dir` values. */
export const BidiDirection = {
  LTR: "ltr",
  RTL: "rtl"
} as const;

/** One of `BidiDirection`'s values. */
export type BidiDirection = (typeof BidiDirection)[keyof typeof BidiDirection];

const RTL_LANGUAGES = new Set(["ar", "he", "iw", "fa", "ur", "yi", "ps", "sd", "ug", "dv", "ckb"]);

/**
 * A locale as `_locales` folders spell it: `en_US`, `he`, `pt_BR`.
 *
 * @param locale - A BCP 47 tag (`en-US`) or a folder name (`en_US`).
 * @returns The folder spelling, with the language lowercase and the region uppercase.
 */
export function normalizeLocale(locale: string) {
  const [language = "", region] = locale.replaceAll("-", "_").split("_");
  return region === undefined || region === ""
    ? language.toLowerCase()
    : `${language.toLowerCase()}_${region.toUpperCase()}`;
}

/**
 * The locales to try for `locale`, as Chrome does: `xx_YY`, then `xx`, then the default locale.
 *
 * @param options - The UI locale and the `default_locale`.
 * @returns The folder names, most specific first, with no repeats.
 */
export function localeChain({ locale, defaultLocale }: { locale: string; defaultLocale: string }) {
  const full = normalizeLocale(locale);
  const [language = ""] = full.split("_");
  return [...new Set([full, language, normalizeLocale(defaultLocale)])].filter(item => item !== "");
}

/**
 * Which way text of `locale` runs.
 *
 * @param locale - Any spelling of a locale.
 * @returns `rtl` for Hebrew, Arabic and the other right-to-left languages, else `ltr`.
 */
export function bidiOf(locale: string) {
  const [language = ""] = normalizeLocale(locale).split("_");
  return RTL_LANGUAGES.has(language) ? BidiDirection.RTL : BidiDirection.LTR;
}
