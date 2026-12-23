import type { KotlinFile } from "./host-sources.ts";

/** A function that makes handlers of the app's requests, up to the map it answers with. */
const FACTORY = /\bfun (?:IdeContext\.)?(?<name>\w+)\([^)]*\)\s*:\s*Map<String, (?:IdeHandler|RequestHandler)>\s*\{/gu;
/** The same written as one expression, up to the blank line behind it. */
const FACTORY_EXPRESSION =
  /\bfun (?:IdeContext\.)?(?<name>\w+)\([^)]*\)\s*:\s*Map<String, (?:IdeHandler|RequestHandler)>\s*=\s*(?<made>.*?)\n(?=\n|\}|$)/gsu;
/** A class made for its handlers; one of routes only reads what it is given. */
const MAKING = /^(?!\w*Routes\()[A-Z]\w*\(/u;
/** What hands something to the project's `HandlerState`, whose block runs once. */
const KEEPING = /\.?\b(?:state|context\.state|ide\.state)\.(?:keep(?:<[^>]*>)?|once\("[^"]*"\)) \{/u;
/** What only a block that runs once may do: make something that lives on, or register with something that does. */
const HOLDING =
  /\bval \w+ =\s*(?:[A-Z]\w*(?:<[^>]*>)?\(|mutable\w+Of\(|ConcurrentHashMap)|\b(?:onEnd|onFinalEnd|Disposer\.register|launch|subscribe|connect)\b/u;

/** The text without the block that opens at the end of `opening`, and that opening. */
function withoutBlock({ text, opening, start }: { text: string; opening: string; start: number }) {
  let depth = 1;
  let end = start + opening.length;
  while (depth > 0 && end < text.length) {
    const character = text[end];
    if (character === "{") {
      depth += 1;
    } else if (character === "}") {
      depth -= 1;
    }

    end += 1;
  }

  return text.slice(0, start) + text.slice(end);
}

function outsideKeeping(text: string) {
  let rest = text;
  for (let found = KEEPING.exec(rest); found !== null; found = KEEPING.exec(rest)) {
    rest = withoutBlock({
      text: rest,
      opening: found[0],
      start: found.index
    });
  }

  return rest;
}

/**
 * The handler factories that hold something themselves, each with the text that does. A development run makes the
 * handlers again after a swap: what a factory made would be made again too, and what the app opened would be lost.
 */
export function factoriesHoldingState(sources: readonly Pick<KotlinFile, "file" | "kotlin">[]) {
  return sources.flatMap(({ file, kotlin }) => {
    const blocks = [...kotlin.matchAll(FACTORY)].map(({ index, 0: opening, groups: { name = "" } = {} }) => {
      const body = kotlin.slice(index + opening.length);
      const end = body.search(/\n {2}return\b/u);
      const setup = outsideKeeping(end === -1 ? body : body.slice(0, end));
      return {
        name,
        held: HOLDING.exec(setup)?.[0]
      };
    });
    const expressions = [...kotlin.matchAll(FACTORY_EXPRESSION)].map(({ groups: { name = "", made = "" } = {} }) => ({
      name,
      held: MAKING.exec(made)?.[0]
    }));
    return [...blocks, ...expressions].flatMap(({ name, held }) =>
      held === undefined ? [] : [`${file}: ${name} (${held.trim()})`]
    );
  });
}
