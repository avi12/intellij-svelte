// The counters of lists and the styles that number them.
import type { RoleGroup } from "./group.ts";

/** What each counter style of the W3C's ready-made ones numbers with. */
const NUMBERED_WITH = {
  afar: "the letters of Afar",
  amharic: "the letters of Amharic",
  "amharic-abegede": "the letters of Amharic, in abegede order",
  ethiopic: "Ethiopic letters",
  "ethiopic-abegede": "Ethiopic letters, in abegede order",
  "ethiopic-abegede-am-et": "the letters of Amharic in Ethiopia, in abegede order",
  "ethiopic-abegede-gez": "the letters of Ge'ez, in abegede order",
  "ethiopic-abegede-ti-er": "the letters of Tigrinya in Eritrea, in abegede order",
  "ethiopic-abegede-ti-et": "the letters of Tigrinya in Ethiopia, in abegede order",
  "ethiopic-halehame": "Ethiopic letters, in halehame order",
  "ethiopic-halehame-aa-er": "the letters of Afar in Eritrea, in halehame order",
  "ethiopic-halehame-aa-et": "the letters of Afar in Ethiopia, in halehame order",
  "ethiopic-halehame-am": "the letters of Amharic, in halehame order",
  "ethiopic-halehame-am-et": "the letters of Amharic in Ethiopia, in halehame order",
  "ethiopic-halehame-gez": "the letters of Ge'ez, in halehame order",
  "ethiopic-halehame-om-et": "the letters of Oromo in Ethiopia, in halehame order",
  "ethiopic-halehame-sid-et": "the letters of Sidama in Ethiopia, in halehame order",
  "ethiopic-halehame-so-et": "the letters of Somali in Ethiopia, in halehame order",
  "ethiopic-halehame-ti-er": "the letters of Tigrinya in Eritrea, in halehame order",
  "ethiopic-halehame-ti-et": "the letters of Tigrinya in Ethiopia, in halehame order",
  "ethiopic-halehame-tig": "the letters of Tigre, in halehame order",
  hangul: "Hangul syllables",
  "hangul-consonant": "Hangul consonants",
  "lower-norwegian": "the small letters of the Norwegian alphabet",
  "upper-norwegian": "the capital letters of the Norwegian alphabet",
  "upper-greek": "capital Greek letters",
  oromo: "the letters of Oromo",
  sidama: "the letters of Sidama",
  somali: "the letters of Somali",
  tigre: "the letters of Tigre",
  "tigrinya-er": "the letters of Tigrinya in Eritrea",
  "tigrinya-er-abegede": "the letters of Tigrinya in Eritrea, in abegede order",
  "tigrinya-et": "the letters of Tigrinya in Ethiopia",
  "tigrinya-et-abegede": "the letters of Tigrinya in Ethiopia, in abegede order",
  urdu: "Urdu digits",
  binary: "binary numbers",
  octal: "octal numbers",
  "lower-hexadecimal": "hexadecimal numbers in small letters",
  "upper-hexadecimal": "hexadecimal numbers in capital letters"
};

export const COUNTER_ROLES: readonly RoleGroup[] = [
  {
    properties: /^counter-reset$/u,
    words: {
      reversed: "Counts the elements down instead of up."
    }
  },
  {
    properties: /^counter-(?:increment|reset|set)$/u,
    words: {
      "list-item": "The counter every list item counts up by itself."
    }
  },
  {
    properties: /^list-style(?:-type)?$/u,
    words: {
      symbols: 'Marks the items with the symbols given, symbols("*" "+").',
      asterisks: "Marks the items with one asterisk, then two, then three, and so on.",
      footnotes: "Marks the items with the signs of footnotes: an asterisk, a double asterisk, a dagger, and so on."
    }
  },
  {
    properties: /^list-style(?:-type)?$/u,
    words: Object.fromEntries(
      Object.entries(NUMBERED_WITH).map(([style, signs]) => [style, `Numbers the items with ${signs}.`])
    )
  }
];
