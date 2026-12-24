// Pages of mdn/content, the source of developer.mozilla.org, as text. They are read at one commit, so the same run gives
// the same text; for newer text move COMMIT to a newer commit of mdn/content and run the fetch again.

const COMMIT = "bf3ae29c839071db41d54ba917e01b5571a809fc";
const RAW = `https://raw.githubusercontent.com/mdn/content/${COMMIT}/files/en-us/web/css/`;
/** Where the CSS pages of MDN are. */
export const MDN_CSS = "https://developer.mozilla.org/docs/Web/CSS/";
const MAX_LENGTH = 320;
const CONCURRENCY = 16;

/** The characters of an address that no file name may have, by what the repository writes for them. */
const FILE_NAMES = {
  "::": "_doublecolon_",
  ":": "_colon_",
  "*": "_star_"
};

/** The markdown of the page at an address of {@link MDN_CSS}; undefined when there is none. */
async function pageAt(url: string) {
  const [path = ""] = url.slice(MDN_CSS.length).split("#");
  let file = path;
  for (const [mark, word] of Object.entries(FILE_NAMES)) {
    file = file.replaceAll(mark, word);
  }

  const response = await fetch(`${RAW}${file.toLowerCase()}/index.md`);
  return response.ok ? response.text() : undefined;
}

/** What `read` makes of the page of each name, by name; a name with no page or nothing to read is left out. */
export async function readPages<Text>({
  urls,
  read
}: {
  urls: ReadonlyMap<string, string>;
  read: (page: string) => Text | undefined;
}) {
  const found = new Map<string, Text>();
  const queue = [...urls];
  async function worker() {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const [name, url] = next;
      const page = await pageAt(url);
      const text = page === undefined ? undefined : read(page);
      if (text !== undefined) {
        found.set(name, text);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return Object.fromEntries([...found].toSorted(([left], [right]) => left.localeCompare(right)));
}

const IMAGE = /!\[[^\]]*\]\([^)]*\)/gu;
/** A macro that names something, `{{cssxref("display")}}`, with the text it shows when that is not the name. */
const REFERENCE =
  /\{\{\s*(?:css(?:xref|ref)|htmlelement|mathmlelement|svgelement|svgattr|domxref|jsxref|glossary|htmlattrxref)\(\s*["']([^"']*)["'](?:\s*,\s*["']([^"']*)["'])?[^}]*\}\}/giu;

/** A sentence of markdown as plain text: macros, links and emphasis removed. */
export function plain(markdown: string) {
  return markdown
    .replace(IMAGE, "")
    .replace(REFERENCE, (_, name, label) =>
      String(label ?? name)
        .replace(/&lt;/gu, "<")
        .replace(/&gt;/gu, ">")
    )
    .replace(/\{\{[^}]*\}\}/gu, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replace(/[`*_]/gu, "")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/\s+/gu, " ")
    .trim();
}

/** The first sentence, cut at the end of a sentence that is not an abbreviation, capped in length. */
export function firstSentence(text: string) {
  // The next one starts with a capital, a type, a parenthesis or the name of a function
  const match = /^(.+?[.!?])(?:\s+(?:[A-Z<(]|\S+\(\))|$)/u.exec(text);
  const sentence = match?.[1] ?? text;
  if (sentence.length <= MAX_LENGTH) {
    return sentence;
  }

  return `${sentence.slice(0, MAX_LENGTH).replace(/\s+\S*$/u, "")}…`;
}
