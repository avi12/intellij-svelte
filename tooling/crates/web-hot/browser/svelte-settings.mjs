// The project's `svelte.config.*` and the preprocessors it names, for every compiler of this repository: `web-hot`'s,
// `svelte-hot`'s and the production build. They run in a worker thread, which is replaced once a module it loaded
// changes: the only way to read ESM, CommonJS and TypeScript settings again without keeping the old copies.
// Only Node builtins are imported here, as `web-hot` loads this file from a `data:` URL.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

// The names Svelte's own tools look for, the first found winning
const CONFIG_NAMES = ["js", "cjs", "mjs", "ts", "cts", "mts"].map(extension => `svelte.config.${extension}`);

function digest(file) {
  try {
    return createHash("sha1").update(readFileSync(file)).digest("base64");
  } catch {
    // A file that is not there is a state of its own: one that appears differs from it
    return "";
  }
}

/** The file as a watcher spells it; `undefined` when not even its folder is there. */
function spell(file) {
  let real;
  try {
    real = realpathSync.native(file);
  } catch {
    const folder = path.dirname(file);
    if (!existsSync(folder)) {
      return undefined;
    }

    real = path.join(realpathSync.native(folder), path.basename(file));
  }

  return real.replaceAll("\\", "/");
}

function spellAll(files) {
  return [...new Set(files.map(spell).filter(file => file !== undefined))];
}

/** Plain values only, as a function cannot leave its thread. */
function transferable(options = {}) {
  return Object.fromEntries(Object.entries(options).filter(([, value]) => typeof value !== "function"));
}

function serveSettings(root) {
  // A preprocessor that logs must not write into a protocol that runs over stdout
  process.stdout.write = process.stderr.write.bind(process.stderr);
  console.log = console.error;
  console.info = console.error;
  console.debug = console.error;
  const loaded = new Map();
  registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith("file:")) {
        const file = fileURLToPath(url);
        // An installed package does not change under a run
        if (!file.split(path.sep).includes("node_modules")) {
          loaded.set(file, digest(file));
        }
      }

      return nextLoad(url, context);
    }
  });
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

  /** Preprocesses a component, and compiles it too when `options` are given: only here do functions among them work. */
  async function run({ job: { id, source, options }, dependencies }) {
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
        compilerOptions: transferable(settings.compilerOptions)
      };
    }

    const { js, warnings } = compiler.compile(code, {
      ...settings.compilerOptions,
      ...options,
      filename: id,
      sourcemap: map ?? undefined
    });
    return {
      code: `${js.code}\n//# sourceMappingURL=${js.map.toUrl()}`,
      warnings: warnings.map(({ message }) => message)
    };
  }

  parentPort.on("message", async ({ requestId, job }) => {
    const dependencies = [];
    let answer;
    try {
      answer = await run({
        job,
        dependencies
      });
    } catch (error) {
      answer = { error: error instanceof Error ? error.message : String(error) };
    }

    parentPort.postMessage({
      requestId,
      answer,
      dependencies,
      loaded: [...loaded]
    });
  });
}

function startWorker({ root, candidates }) {
  const worker = new Worker(new URL(import.meta.url), {
    workerData: {
      svelteSettingsRoot: root
    },
    execArgv: ["--disable-warning=ExperimentalWarning"]
  });
  const pending = new Map();
  const state = {
    /** What the worker's settings were read from, as it was then. */
    loaded: new Map(candidates.map(file => [file, digest(file)])),
    isRetired: false,
    isDead: false,
    lastRequest: 0
  };

  function settle() {
    if (pending.size > 0) {
      return;
    }

    if (state.isRetired) {
      void worker.terminate();
    } else {
      worker.unref();
    }
  }

  function fail(error) {
    state.isDead = true;
    for (const { reject } of pending.values()) {
      reject(error);
    }

    pending.clear();
  }

  worker.on("message", reply => {
    for (const [file, seen] of reply.loaded) {
      state.loaded.set(file, seen);
    }

    pending.get(reply.requestId)?.resolve(reply);
    pending.delete(reply.requestId);
    settle();
  });
  worker.on("error", fail);
  worker.on("exit", () => fail(new Error("the Svelte settings stopped their thread")));
  worker.unref();

  return {
    state,
    ask(job) {
      const { promise, resolve, reject } = Promise.withResolvers();
      state.lastRequest += 1;
      pending.set(state.lastRequest, {
        resolve,
        reject
      });
      worker.ref();
      worker.postMessage({
        requestId: state.lastRequest,
        job
      });
      return promise;
    },
    /** Ends the worker once it has answered what it was asked. */
    retire() {
      state.isRetired = true;
      settle();
    }
  };
}

/**
 * The settings of the project in `root`, current at every call.
 *
 * @example
 *   const settings = createSvelteSettings(root);
 *   const { code, compilerOptions, inputs, error } = await settings.process({ id, source });
 */
export function createSvelteSettings(root) {
  const candidates = CONFIG_NAMES.map(name => path.join(root, name));
  let running;

  function current() {
    const isStale =
      running && (running.state.isDead || [...running.state.loaded].some(([file, seen]) => digest(file) !== seen));
    if (isStale) {
      running.retire();
      running = undefined;
    }

    running ??= startWorker({
      root,
      candidates
    });
    return running;
  }

  return {
    hasConfig: () => candidates.some(file => existsSync(file)),
    /** The files whose appearing gives the project settings. */
    configCandidates: () => spellAll(candidates),
    /** `inputs` of the answer are the other files it was made from: an edit of one calls for another call. */
    async process(job) {
      const worker = current();
      const { answer, dependencies } = await worker.ask(job);
      return {
        ...answer,
        inputs: spellAll([...worker.state.loaded.keys(), ...dependencies])
      };
    }
  };
}

if (!isMainThread && workerData?.svelteSettingsRoot) {
  serveSettings(workerData.svelteSettingsRoot);
}
