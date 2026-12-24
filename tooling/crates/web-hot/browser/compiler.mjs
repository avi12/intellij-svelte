// Compiles components and rune modules with the project's own Svelte, for `web-hot`: one JSON request per line.
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [, root, pages] = process.argv;
const require = createRequire(path.join(root, "package.json"));
// The compiler's warnings and anything a preprocessor logs must not reach the protocol
console.log = console.error;

// The scripts beside this one, which the server passes along: this script has no folder to import them from
function fromText(text) {
  return import(`data:text/javascript,${encodeURIComponent(text)}`);
}

const { createSvelteSettings, describeError } = await fromText(process.env.WEB_HOT_SETTINGS);
const { stripTypes } = await fromText(process.env.WEB_HOT_STRIP_TYPES);
const { readLatestSyntax } = await fromText(process.env.WEB_HOT_SYNTAX);
readLatestSyntax();
const settings = createSvelteSettings({
  root,
  pages,
  transform: process.env.WEB_HOT_TRANSFORM
});

async function loadCompiler() {
  const compiler = await import(pathToFileURL(require.resolve("svelte/compiler")).href);
  return compiler.default ?? compiler;
}

const compiling = loadCompiler();

/** `kind` is `svelte` for a component or rune module, any other for what the settings' thread does. */
async function build({ id, source, kind, jsxImportSource }) {
  if (kind !== "svelte") {
    return settings.process({
      id,
      source,
      jsxImportSource,
      task: kind
    });
  }

  const options = {
    dev: true,
    generate: "client"
  };
  const isComponent = id.endsWith(".svelte");
  if (isComponent) {
    const built = await settings.process({
      id,
      source,
      options: {
        ...options,
        hmr: true
      }
    });
    return {
      ...built,
      code: keepingComponent(built.code)
    };
  }

  const { compileModule } = await compiling;
  const script = id.endsWith(".ts") ? stripTypes(source) : source;
  const { js, warnings } = compileModule(script, {
    ...options,
    filename: id
  });
  return {
    code: `${js.code}\n//# sourceMappingURL=${js.map.toUrl()}`,
    warnings: warnings.map(({ message }) => message)
  };
}

/** Where Svelte's compiler makes the wrapper a component hot swaps through. */
const WRAPPER = /\b([\w$]+) = \$\.hmr\(\1\);/;
const KEEP = 'import { keepComponent as __webHotKeep } from "/@web-hot/components.js";';

/** The compiled component, made to export the same one in every version (`components.js`). */
function keepingComponent(code) {
  if (!WRAPPER.test(code)) {
    return code;
  }

  const kept = code.replace(
    WRAPPER,
    (_, name) => `${name} = __webHotKeep({ hot: import.meta.hot, wrapper: $.hmr(${name}), key: $.HMR });`
  );
  // On the first line, so source map lines still hold
  return `${KEEP}${kept}`;
}

async function answerTo(line) {
  const { requestId, ...job } = JSON.parse(line);
  const { id } = job;
  let answer;
  try {
    const { warnings = [], ...built } = await build(job);
    for (const warning of warnings) {
      console.error(`${id}: ${warning}`);
    }

    answer = built;
  } catch (error) {
    answer = describeError({
      error,
      id
    });
  }

  process.stdout.write(
    `${JSON.stringify({
      requestId,
      ...answer
    })}\n`
  );
}

let begun = "";
process.stdin.setEncoding("utf8");
// Only a line feed ends a request: `node:readline` ends one at U+2028 and U+2029 too, which a source may hold
process.stdin.on("data", chunk => {
  const lines = `${begun}${chunk}`.split("\n");
  begun = lines.pop() ?? "";
  for (const line of lines) {
    void answerTo(line);
  }
});
// The server holds the other end: once it is gone, nothing waits for an answer, and a preprocessor that never
// finishes must not keep this process alive
process.stdin.on("close", () => process.exit());
