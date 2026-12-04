/** One language `detectLanguage` found: its BCP 47 code and the share of the letters it covers, in percent. */
export interface DetectedLanguage {
  readonly language: string;
  readonly percentage: number;
}

const FULL = 100;
const RELIABLE_SHARE = 90;
const SCRIPTS = [
  {
    language: "he",
    pattern: /\p{Script=Hebrew}/u
  },
  {
    language: "ar",
    pattern: /\p{Script=Arabic}/u
  },
  {
    language: "ru",
    pattern: /\p{Script=Cyrillic}/u
  },
  {
    language: "el",
    pattern: /\p{Script=Greek}/u
  },
  {
    language: "ja",
    pattern: /\p{Script=Hiragana}|\p{Script=Katakana}/u
  },
  {
    language: "ko",
    pattern: /\p{Script=Hangul}/u
  },
  {
    language: "zh",
    pattern: /\p{Script=Han}/u
  },
  {
    language: "th",
    pattern: /\p{Script=Thai}/u
  },
  {
    language: "hi",
    pattern: /\p{Script=Devanagari}/u
  }
] as const;
const LATIN = /\p{Script=Latin}/u;
const LATIN_HINTS = [
  {
    language: "fr",
    pattern: /\b(?:le|la|les|des|une|est|et|pour|avec|dans)\b|[àâçéèêëîïôùûœ]/giu
  },
  {
    language: "de",
    pattern: /\b(?:der|die|das|und|ist|nicht|mit|ein|eine)\b|[äöüß]/giu
  },
  {
    language: "es",
    pattern: /\b(?:el|los|las|una|es|para|con|que)\b|[ñ¿¡áíóú]/giu
  },
  {
    language: "en",
    pattern: /\b(?:the|and|is|are|to|of|with|for|that)\b/giu
  }
] as const;

function latinLanguageOf(text: string) {
  const scored = LATIN_HINTS.map(({ language, pattern }) => ({
    language,
    hits: (text.match(pattern) ?? []).length
  }));
  let best = {
    language: "en",
    hits: 0
  };
  for (const item of scored) {
    if (item.hits > best.hits) {
      best = item;
    }
  }

  return best.language;
}

/**
 * Guesses the languages of `text`, as `chrome.i18n.detectLanguage` answers: by script (Hebrew, Cyrillic, Han...),
 * and for Latin script by the common words and accents of a few languages. A heuristic, not a model.
 *
 * @example
 *   const { languages } = detectLanguage("שלום עולם"); // languages[0].language === "he"
 * @param text - The text to look at.
 * @returns The languages found with their share of the letters, largest first; `isReliable` says one covers most of it.
 */
export function detectLanguage(text: string) {
  const letters = Array.from(text).filter(char => /\p{L}/u.test(char));
  const counts = new Map<string, number>();
  for (const char of letters) {
    const script = SCRIPTS.find(({ pattern }) => pattern.test(char));
    const language = script?.language ?? (LATIN.test(char) ? latinLanguageOf(text) : "und");
    counts.set(language, (counts.get(language) ?? 0) + 1);
  }

  const languages: DetectedLanguage[] = [...counts]
    .map(([language, count]) => ({
      language,
      percentage: Math.round((count / letters.length) * FULL)
    }))
    .sort((left, right) => right.percentage - left.percentage);
  const [top] = languages;
  return {
    isReliable: top !== undefined && top.percentage >= RELIABLE_SHARE && top.language !== "und",
    languages
  };
}
