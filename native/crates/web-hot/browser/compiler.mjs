// Compiles components and rune modules with the project's own Svelte, for `web-hot`: one JSON request per line.
import { existsSync } from "node:fs";
import { createRequire, stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const root = process.argv[1];
const require = createRequire(path.join(root, "package.json"));
// The compiler's warnings and anything a preprocessor logs must not reach the protocol
console.log = console.error;

async function load() {
  const compiler = await import(pathToFileURL(require.resolve("svelte/compiler")).href);
  const config = path.join(root, "svelte.config.js");
  const settings = existsSync(config) ? (await import(pathToFileURL(config).href)).default : {};
  return {
    ...(compiler.default ?? compiler),
    settings
  };
}

const loaded = load();

async function build({ id, source }) {
  const { compile, compileModule, preprocess, settings } = await loaded;
  const options = {
    filename: id,
    dev: true,
    generate: "client"
  };
  const isComponent = id.endsWith(".svelte");
  if (!isComponent) {
    const script = id.endsWith(".ts") ? stripTypeScriptTypes(source) : source;
    return compileModule(script, options);
  }

  const processed = settings.preprocess
    ? (await preprocess(source, settings.preprocess, { filename: id })).code
    : source;
  return compile(processed, {
    ...settings.compilerOptions,
    ...options,
    hmr: true,
    css: "injected"
  });
}

createInterface({ input: process.stdin }).on("line", async line => {
  const { requestId, id, source } = JSON.parse(line);
  let answer;
  try {
    const { js, warnings } = await build({
      id,
      source
    });
    for (const warning of warnings) {
      console.error(`${id}: ${warning.message}`);
    }

    answer = { code: `${js.code}\n//# sourceMappingURL=${js.map.toUrl()}` };
  } catch (error) {
    answer = { error: error instanceof Error ? error.message : String(error) };
  }

  process.stdout.write(
    `${JSON.stringify({
      requestId,
      ...answer
    })}\n`
  );
});
