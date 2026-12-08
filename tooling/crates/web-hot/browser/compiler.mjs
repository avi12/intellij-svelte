// Compiles components and rune modules with the project's own Svelte, for `web-hot`: one JSON request per line.
import { createRequire, stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";

const root = process.argv[1];
const require = createRequire(path.join(root, "package.json"));
// The compiler's warnings and anything a preprocessor logs must not reach the protocol
console.log = console.error;

// `svelte-settings.mjs`, which the server passes along: this script has no folder to import it from
const SHARED = `data:text/javascript,${encodeURIComponent(process.env.WEB_HOT_SETTINGS)}`;
const { createSvelteSettings } = await import(SHARED);
const settings = createSvelteSettings(root);

async function loadCompiler() {
  const compiler = await import(pathToFileURL(require.resolve("svelte/compiler")).href);
  return compiler.default ?? compiler;
}

const compiling = loadCompiler();

async function build({ id, source }) {
  const options = {
    dev: true,
    generate: "client"
  };
  const isComponent = id.endsWith(".svelte");
  if (isComponent) {
    return settings.process({
      id,
      source,
      options: {
        ...options,
        hmr: true,
        css: "injected"
      }
    });
  }

  const { compileModule } = await compiling;
  const script = id.endsWith(".ts") ? stripTypeScriptTypes(source) : source;
  const { js, warnings } = compileModule(script, {
    ...options,
    filename: id
  });
  return {
    code: `${js.code}\n//# sourceMappingURL=${js.map.toUrl()}`,
    warnings: warnings.map(({ message }) => message)
  };
}

createInterface({ input: process.stdin }).on("line", async line => {
  const { requestId, id, source } = JSON.parse(line);
  let answer;
  try {
    const { warnings = [], ...built } = await build({
      id,
      source
    });
    for (const warning of warnings) {
      console.error(`${id}: ${warning}`);
    }

    answer = built;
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
