// A custom property takes any tokens as its value, a block in braces too. Svelte takes the `{` for a nested rule and
// refuses the component, although it is the style engine that reads the `<style>` of the IDE's UI. So Svelte is shown a
// value it can read, of the same length: what it finds in the rest keeps its place.

/** A component's styles, after what may only name the tag: a comment and a script are passed over whole. */
const STYLE =
  /<!--[^]*?-->|<script(?:"[^"]*"|'[^']*'|[^"'>])*>[^]*?<\/script|(<style(?:"[^"]*"|'[^']*'|[^"'>])*>)([^]*?)(?=<\/style)/gu;
/** What is read whole, as a mark in it is text, or else one character. */
const TOKEN = /\/\*[^]*?\*\/|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|\\[^]|\burl\([^"')]*\)|\S/gu;
const CUSTOM_PROPERTY = /--(?:\\[^]|[^\s:;{}/\\])*(?:\s|\/\*[^]*?\*\/)*:/uy;
const COMMENT_START = "/*";
const OPENING = /^[{([]$/u;
const CLOSING = /^[})\]]$/u;
const FILLED = /[^\r\n]/gu;
const FILLER = "x";

interface Block {
  readonly start: number;
  readonly end: number;
}

/** Where the value that starts at `from` ends, and the outermost blocks in it. */
function readValue({ css, from }: { css: string; from: number }) {
  const blocks: Block[] = [];
  let depth = 0;
  let start = from;
  for (const { 0: token, index } of css.slice(from).matchAll(TOKEN)) {
    const place = from + index;
    const isEnd = depth === 0 && (token === ";" || CLOSING.test(token));
    if (isEnd) {
      return {
        blocks,
        end: place
      };
    }

    if (OPENING.test(token)) {
      start = depth === 0 ? place : start;
      depth += 1;
    } else if (CLOSING.test(token)) {
      depth -= 1;
      const isBlock = depth === 0 && css.slice(start, place).includes("{");
      if (isBlock) {
        blocks.push({
          start,
          end: place + 1
        });
      }
    }
  }
  return {
    blocks,
    end: css.length
  };
}

function fillBlocks(css: string) {
  let filled = css;
  let isItemStart = false;
  let resumed = 0;
  for (const { 0: token, index } of css.matchAll(TOKEN)) {
    const isSkipped = index < resumed || token.startsWith(COMMENT_START);
    if (isSkipped) {
      continue;
    }

    CUSTOM_PROPERTY.lastIndex = index;
    const isCustomProperty = isItemStart && CUSTOM_PROPERTY.test(css);
    if (isCustomProperty) {
      const { blocks, end } = readValue({
        css,
        from: CUSTOM_PROPERTY.lastIndex
      });
      for (const block of blocks) {
        const filler = css.slice(block.start, block.end).replaceAll(FILLED, found => FILLER.repeat(found.length));
        filled = filled.slice(0, block.start) + filler + filled.slice(block.end);
      }

      resumed = end;
      continue;
    }

    isItemStart = token === "{" || token === "}" || token === ";";
  }
  return filled;
}

/**
 * A component whose styles Svelte can parse: the blocks that custom properties hold (`--card: { gap: 4px }`) are filled
 * with a letter. Every other character stays where it is, so what is found in the parsed component is found in `source`.
 *
 * @param source - The component.
 * @returns The component to parse, as long as `source`.
 * @example
 *   const { css } = parse(withFilledBlocks(source), { modern: true });
 *   const styles = source.slice(css.content.start, css.content.end);
 */
export function withFilledBlocks(source: string) {
  return source.replaceAll(STYLE, (found, tag?: string, css = "") =>
    tag === undefined ? found : tag + fillBlocks(css)
  );
}
