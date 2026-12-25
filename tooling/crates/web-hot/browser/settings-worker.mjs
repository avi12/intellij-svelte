// The thread of `svelte-settings.mjs`, which reads the project's config and runs what it names. Only Node builtins are
// imported here, as `web-hot` loads this file from a `data:` URL; what both sides share comes from the URL it is given.
import { existsSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parentPort, workerData } from "node:worker_threads";

const { CONFIG_NAMES, describeError, digest, HASH_ARGUMENT, mapProperties } = await import(workerData.shared);
const { adviseOnStyle, readLatestSyntax, refuseEarlyDisposal } = await import(workerData.syntax);
readLatestSyntax();
const SASS = /\.s([ac])ss$/;
const QUERY = /\?.*$/;
const DOCUMENT = /\.mdx$/;
const MDX = "@mdx-js/mdx";
/** What a component's code calls when it holds its styles itself: a custom element, or `css: "injected"`. */
const INJECTED_STYLE = "$.append_styles(";
/** The constants of Svelte's own hash: the seed, the shift and the base it is written in. */
const HASH = {
  SEED: 5381,
  SHIFT: 5,
  BASE: 36
};

/** The plain values, and the names of the functions, which cannot leave their thread. */
function transferable(options = {}) {
  const entries = Object.entries(options);
  return {
    compilerOptions: Object.fromEntries(entries.filter(([, value]) => typeof value !== "function")),
    functions: entries.filter(([, value]) => typeof value === "function").map(([name]) => name)
  };
}

/** Svelte's own hash, which `cssHash` is given. */
function svelteHash(text) {
  const characters = text.replaceAll("\r", "");
  let hash = HASH.SEED;
  let index = characters.length;
  while (index--) {
    hash = ((hash << HASH.SHIFT) - hash) ^ characters.charCodeAt(index);
  }

  return (hash >>> 0).toString(HASH.BASE);
}

/** Wakes a caller that blocks on `signal`. */
function wake({ port, signal, message }) {
  port.postMessage(message);
  Atomics.store(signal, 0, 1);
  Atomics.notify(signal, 0);
}

/** Records in `loaded` every file as it is loaded, whatever depends on it. */
function watchLoads(loaded) {
  registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith("file:")) {
        const file = fileURLToPath(url);
        loaded.set(file, digest(file));
      }

      return nextLoad(url, context);
    }
  });
}

/**
 * What was loaded since the last answer, which is all that is new: a module is loaded once in a thread. A file that
 * is gone by now was a temporary one, such as a bundled config, whose removal says nothing about the thread.
 */
function takeLoaded(loaded) {
  const taken = [...loaded].filter(([file]) => existsSync(file));
  loaded.clear();
  return taken;
}

/** Sass the project installed. */
async function compileSass({ require, file, source, isIndented, dependencies }) {
  const sass = await import(pathToFileURL(require.resolve("sass")).href);
  const compileString = sass.compileString ?? sass.default.compileString;
  const { css, loadedUrls } = compileString(source, {
    url: pathToFileURL(file),
    syntax: isIndented ? "indented" : "scss"
  });
  dependencies.push(...loadedUrls.filter(url => url.protocol === "file:").map(url => fileURLToPath(url)));
  return { css };
}

/** MDX the project installed; `undefined` when it has none. */
async function compileDocument({ require, source, jsxImportSource }) {
  let entry;
  try {
    entry = require.resolve(MDX);
  } catch {
    return undefined;
  }

  const { compile } = await import(pathToFileURL(entry).href);
  const options = jsxImportSource
    ? {
        jsxImportSource
      }
    : {};
  return { code: String(await compile(source, options)) };
}

/** Anything a browser has that a module may reach for as it loads: every property and call gives another. */
function browserStub() {
  const stub = new Proxy(function () {}, {
    get: (_, name) => (name === Symbol.toPrimitive ? () => "" : stub),
    apply: () => stub,
    construct: () => stub
  });
  return stub;
}

/** What a `CommonJS` module exports by name, as it says when it runs. */
function exportedNames({ require, file }) {
  let exports;
  try {
    exports = require(file);
  } catch {
    // It reaches for what only a browser has
    globalThis.window ??= globalThis;
    globalThis.self ??= globalThis;
    globalThis.document ??= browserStub();
    exports = require(file);
  }

  const isHolder = exports !== null && (typeof exports === "object" || typeof exports === "function");
  return { names: isHolder ? Object.keys(exports) : [] };
}

/** What the project's transform, or else Sass, makes of a file that is no component. */
function createTransformer({ require, transform }) {
  let hooking;

  async function runHook({ job: { id, source }, file, dependencies }) {
    hooking ??= import(pathToFileURL(transform).href);
    const module = await hooking;
    const hook = module.default ?? module.transform;
    if (typeof hook !== "function") {
      throw new Error(`${transform} must export a function as its default: ({ id, source }) => ({ code, inputs })`);
    }

    function record(inputs = []) {
      dependencies.push(...inputs.map(input => path.resolve(path.dirname(file), input)));
    }

    let made;
    try {
      made = await hook({
        id,
        source
      });
    } catch (error) {
      // What it read by then: an edit of one of those files may mend it
      record(error?.inputs);
      throw error;
    }

    if (!made) {
      return undefined;
    }

    const { code, css, names, inputs, error } = made;
    record(inputs);

    if (error !== undefined) {
      throw error;
    }

    return css === undefined
      ? { code }
      : {
          css,
          cssNames: names
        };
  }

  return async ({ job, dependencies }) => {
    const { id, source, jsxImportSource } = job;
    const file = path.resolve(id.replace(QUERY, ""));
    const made = transform
      ? await runHook({
          job,
          file,
          dependencies
        })
      : undefined;
    if (made) {
      return made;
    }

    const isPlain = !id.includes("?");
    const [, kind] = SASS.exec(file) ?? [];
    if (isPlain && kind !== undefined) {
      return compileSass({
        require,
        file,
        source,
        isIndented: kind === "a",
        dependencies
      });
    }

    const isDocument = isPlain && DOCUMENT.test(file);
    const document = isDocument
      ? await compileDocument({
          require,
          source,
          jsxImportSource
        })
      : undefined;
    return document ?? { isDeclined: true };
  };
}

/**
 * What scopes the names of a CSS module: the project's own Vite, as its build does it, with the `css` settings of the
 * config in the pages' folder or else in the root. It declines when the project has no Vite.
 */
function createNameScoper({ require, folders, loaded }) {
  async function open() {
    let entry;
    try {
      entry = require.resolve("vite");
    } catch {
      return undefined;
    }

    const vite = await import(pathToFileURL(entry).href);
    let css = {};
    for (const folder of folders) {
      const found = await vite.loadConfigFromFile(
        {
          command: "serve",
          mode: "development"
        },
        undefined,
        folder,
        "silent"
      );
      if (found) {
        ({ css = {} } = found.config);
        // An edit of the config replaces this thread, as one of a module it imported does
        for (const file of [found.path, ...found.dependencies.map(name => path.resolve(name))]) {
          loaded.set(file, digest(file));
        }

        break;
      }
    }

    const config = await vite.resolveConfig(
      {
        root: folders.at(-1),
        configFile: false,
        logLevel: "warn",
        css: {
          ...css,
          // The sheet has been through these
          postcss: {
            plugins: []
          }
        }
      },
      "serve"
    );
    return {
      vite,
      config
    };
  }

  let opening;
  return async ({ job: { id, source }, dependencies }) => {
    opening ??= open();
    const opened = await opening;
    if (!opened) {
      return { isDeclined: true };
    }

    const { vite, config } = opened;
    // It is CSS by now, whatever the file is written in
    const file = `${id.slice(0, id.lastIndexOf("."))}.css`;
    const { code, modules, deps } = await vite.preprocessCSS(source, file, config);
    dependencies.push(...(deps ?? []));
    return {
      css: code,
      cssNames: modules ?? {}
    };
  };
}

function compileComponent({ compiler, code, options }) {
  try {
    return compiler.compile(code, options);
  } catch (error) {
    throw adviseOnStyle({
      error,
      source: code
    });
  }
}

function serveSettings({ root, pages, transform }) {
  // A preprocessor that logs must not write into a protocol that runs over stdout
  process.stdout.write = process.stderr.write.bind(process.stderr);
  console.log = console.error;
  console.info = console.error;
  console.debug = console.error;
  const loaded = new Map();
  watchLoads(loaded);
  const require = createRequire(path.join(root, "package.json"));

  async function load() {
    const imported = await import(pathToFileURL(require.resolve("svelte/compiler")).href);
    const file = CONFIG_NAMES.map(name => path.join(root, name)).find(candidate => existsSync(candidate));
    const settings = file ? (await import(pathToFileURL(file).href)).default : {};
    return {
      compiler: imported.default ?? imported,
      settings: settings ?? {}
    };
  }

  let loading;
  const transformFile = createTransformer({
    require,
    transform
  });
  const scopeNames = createNameScoper({
    require,
    folders: [pages, root],
    loaded
  });

  /** Preprocesses a component, and compiles it too when `options` are given: only here do functions among them work. */
  async function run({ job, dependencies }) {
    const { id, source, options, task } = job;
    if (task === "names") {
      return exportedNames({
        require,
        file: path.resolve(id)
      });
    }

    if (task === "transform") {
      return transformFile({
        job,
        dependencies
      });
    }

    if (task === "cssModule") {
      return scopeNames({
        job,
        dependencies
      });
    }

    loading ??= load();
    const { compiler, settings } = await loading;
    let code = source;
    let map;
    if (settings.preprocess) {
      const processed = await compiler.preprocess(source, settings.preprocess, { filename: id });
      ({ code, map } = processed);
      dependencies.push(...(processed.dependencies ?? []).map(file => path.resolve(path.dirname(id), file)));
    }

    if (!options) {
      return {
        code,
        map: map ? JSON.parse(JSON.stringify(map)) : undefined,
        ...transferable(settings.compilerOptions)
      };
    }

    const { ast, js, css, warnings } = compileComponent({
      compiler,
      code,
      options: {
        ...settings.compilerOptions,
        ...options,
        filename: id,
        sourcemap: map ?? undefined
      }
    });
    refuseEarlyDisposal({
      root: ast,
      source: code
    });

    return {
      code: `${js.code}\n//# sourceMappingURL=${js.map.toUrl()}`,
      css: css?.code,
      isStyleInjected: js.code.includes(INJECTED_STYLE),
      warnings: warnings.map(({ message }) => message)
    };
  }

  /** Runs a function among the compiler options, for a compile in another thread, which waits. */
  async function call({ name, args }) {
    const { settings } = await loading;
    const restored = args.map(argument =>
      mapProperties({
        argument,
        map: value => (value === HASH_ARGUMENT ? svelteHash : value)
      })
    );
    try {
      return { value: settings.compilerOptions[name](...restored) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  parentPort.on("message", async ({ requestId, job, invocation, port, signal }) => {
    if (invocation) {
      wake({
        port,
        signal,
        message: await call(invocation)
      });
      return;
    }

    const dependencies = [];
    let answer;
    try {
      answer = await run({
        job,
        dependencies
      });
    } catch (error) {
      answer = describeError({
        error,
        id: job.id
      });
    }

    const reply = {
      requestId,
      answer,
      dependencies,
      loaded: takeLoaded(loaded)
    };
    if (port) {
      wake({
        port,
        signal,
        message: reply
      });
    } else {
      parentPort.postMessage(reply);
    }
  });
}

serveSettings({
  root: workerData.svelteSettingsRoot,
  pages: workerData.pages ?? workerData.svelteSettingsRoot,
  transform: workerData.transform
});
