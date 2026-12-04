import { registerHooks } from "node:module";

// Wraps the TypeScript engine's entry points so `dump-fixtures.ts` sees every call the tests make: each wrapper
// hands the call to `globalThis.styleEngineRecorder`, which records the outermost ones.

interface Wrap {
  readonly file: string;
  readonly name: string;
}

const WRAPS: readonly Wrap[] = [
  {
    file: "/src/css/resolve/cascade.ts",
    name: "computeStyle"
  },
  {
    file: "/src/css/selectors/selector.ts",
    name: "parseSelector"
  },
  {
    file: "/src/css/selectors/selector.ts",
    name: "matchesSelector"
  },
  {
    file: "/src/css/resolve/media.ts",
    name: "parseMediaQuery"
  },
  {
    file: "/src/css/stylesheet/parse.ts",
    name: "parseStylesheet"
  }
];

function wrapSource({ source, url }: { source: string; url: string }) {
  let text = source;
  for (const { name } of WRAPS.filter(wrap => url.endsWith(wrap.file))) {
    text = text.replace(`export function ${name}(`, `function ${name}__inner(`);
    text += `\nexport function ${name}(input) {\n  const recorder = globalThis.styleEngineRecorder;\n  return recorder ? recorder.call("${name}", input, ${name}__inner) : ${name}__inner(input);\n}\n`;
  }

  return text;
}

registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    const isWrapped = WRAPS.some(wrap => url.endsWith(wrap.file));
    if (!isWrapped || loaded.source === undefined || loaded.source === null) {
      return loaded;
    }

    return {
      ...loaded,
      source: wrapSource({
        source: typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source),
        url
      })
    };
  }
});
