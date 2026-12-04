// An SVG from a file or from the web is untrusted input, and the host draws it. This keeps the shapes and drops
// whatever can run code or reach out: scripts, foreign content, animation that rewrites links, event attributes,
// every link that is not to a part of the same picture, and every `url(...)` that is not a reference to one. It
// works on tags, not a DOM, and removes what it does not recognise as safe instead of trying to repair it.

const MAX_LENGTH = 1_000_000;
// Removed with everything inside them
const FORBIDDEN_ELEMENTS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "audio",
  "video",
  "canvas",
  "animate",
  "set",
  "animatemotion",
  "animatetransform",
  "handler",
  "listener",
  "link",
  "meta",
  "image"
]);
const TAG =
  /<(?<closing>\/?)(?<name>[A-Za-z][\w:.-]*)(?<attributes>(?:"[^"]*"|'[^']*'|[^'">])*?)(?<selfClosing>\/?)>/gu;
const ATTRIBUTE = /(?<name>[^\s"'<>/=]+)(?:\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\s"'>]+)))?/gu;
const CDATA = /<!\[CDATA\[(?<content>[\s\S]*?)\]\]>/gu;
const DECLARATION = /<![^>]*>/gu;
const SVG_START = /<svg[\s>]/iu;
const COMMENT = /<!--[\s\S]*?-->/gu;
const PROCESSING_INSTRUCTION = /<\?[\s\S]*?\?>/gu;
const REFERENCE = /^#[\w.:-]+$/u;
const URL_FUNCTION = /url\(\s*(?<quote>["']?)(?<target>[^)"']*)\k<quote>\s*\)/giu;
const LINK_ATTRIBUTES = new Set(["href", "xlink:href", "src"]);
const RISKY_WORDS = ["@import", "expression(", "javascript:", "vbscript:", "data:", "-moz-binding", "behavior:", "\\"];
const LAST_PRINTABLE_CONTROL = 0x20;
const FIRST_C1 = 0x7f;
const LAST_C1 = 0x9f;

/** The text with its spaces and control characters taken out, as a browser reads `java\tscript:`. */
function withoutControls(text: string) {
  return Array.from(text)
    .filter(character => {
      const code = character.codePointAt(0) ?? 0;
      const isControl = code <= LAST_PRINTABLE_CONTROL || (code >= FIRST_C1 && code <= LAST_C1);
      return !isControl;
    })
    .join("")
    .toLowerCase();
}

function hasOnlyLocalUrls(value: string) {
  return [...value.matchAll(URL_FUNCTION)].every(match => REFERENCE.test(match.groups?.["target"] ?? ""));
}

/** Whether a stylesheet or a `style` attribute can neither fetch nor run anything: no imports, no foreign `url(...)`. */
function isSafeCss(css: string) {
  const readable = withoutControls(css);
  const isRisky = RISKY_WORDS.some(word => readable.includes(word));
  return !isRisky && hasOnlyLocalUrls(css);
}

function isSafeAttribute({ name, value }: { name: string; value: string }) {
  const lower = name.toLowerCase();
  const isScriptHook = lower.startsWith("on") || lower === "is";
  if (isScriptHook) {
    return false;
  }

  if (lower === "style") {
    return isSafeCss(value);
  }

  if (LINK_ATTRIBUTES.has(lower)) {
    return REFERENCE.test(value);
  }

  return isSafeCss(value);
}

function cleanAttributes(attributes: string) {
  const kept: string[] = [];
  for (const { groups } of attributes.matchAll(ATTRIBUTE)) {
    const name = groups?.["name"];
    const value = groups?.["double"] ?? groups?.["single"] ?? groups?.["bare"] ?? "";
    const isKept =
      name !== undefined &&
      isSafeAttribute({
        name,
        value
      });
    if (isKept) {
      kept.push(`${name}="${value.replaceAll('"', "&quot;")}"`);
    }
  }

  return kept.length === 0 ? "" : ` ${kept.join(" ")}`;
}

/** Everything before the root (a doctype with entities, processing instructions, comments) and every declaration. */
function bodyOf(source: string) {
  const unwrapped = source
    .replaceAll(COMMENT, "")
    .replaceAll(PROCESSING_INSTRUCTION, "")
    .replaceAll(CDATA, "$<content>");
  const start = unwrapped.search(SVG_START);
  return start === -1 ? "" : unwrapped.slice(start).replaceAll(DECLARATION, "");
}

/**
 * Makes SVG source safe to hand to the host: no script or foreign content, no event attributes, no links to
 * anything outside the picture, no stylesheet that imports or fetches, no doctype or entities.
 *
 * @example
 * sanitizeSvg('<svg viewBox="0 0 1 1"><script>x()</script><path d="M0 0"/></svg>'); // the svg without the script
 *
 * @param source - The text of an SVG file.
 * @returns The cleaned source, or `null` when it is not an SVG, too large, or leaves an element unclosed.
 */
export function sanitizeSvg(source: string) {
  if (source.length > MAX_LENGTH) {
    return null;
  }

  const body = bodyOf(source);
  let output = "";
  let lastEnd = 0;
  // The forbidden element being skipped, with how deep its own kind is nested inside it
  let skipping: {
    name: string;
    depth: number;
  } | null = null;
  let isInStyle = false;
  for (const match of body.matchAll(TAG)) {
    const { closing, name = "", attributes = "", selfClosing } = match.groups ?? {};
    const lowerName = name.toLowerCase();
    const isClosing = closing === "/";
    const isSelfClosing = selfClosing === "/";
    const text = body.slice(lastEnd, match.index).replaceAll("<", "");
    lastEnd = match.index + match[0].length;

    if (skipping === null) {
      const isUnsafeStyle = isInStyle && !isSafeCss(text);
      output += isUnsafeStyle ? "" : text;
    }

    if (skipping !== null) {
      const isSameKind = lowerName === skipping.name && !isSelfClosing;
      const step = isClosing ? -1 : 1;
      skipping.depth += isSameKind ? step : 0;
      skipping = skipping.depth === 0 ? null : skipping;
      continue;
    }

    if (FORBIDDEN_ELEMENTS.has(lowerName)) {
      const isEmpty = isClosing || isSelfClosing;
      skipping = isEmpty
        ? null
        : {
            name: lowerName,
            depth: 1
          };
      continue;
    }

    isInStyle = lowerName === "style" && !isClosing && !isSelfClosing;
    output += isClosing ? `</${name}>` : `<${name}${cleanAttributes(attributes)}${isSelfClosing ? "/" : ""}>`;
  }

  const isUnclosed = skipping !== null;
  const result = `${output}${isUnclosed ? "" : body.slice(lastEnd).replaceAll("<", "")}`.trim();
  const isSvg = !isUnclosed && SVG_START.test(result);
  return isSvg ? result : null;
}
