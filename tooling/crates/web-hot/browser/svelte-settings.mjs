// The project's `svelte.config.*` and the preprocessors it names, for every compiler of this repository: `web-hot`'s,
// `svelte-hot`'s and the production build. They run in a worker thread, which is replaced once a module it loaded
// changes: the only way to read ESM, CommonJS and TypeScript settings again without keeping the old copies.
// Only Node builtins are imported here, as `web-hot` loads this file from a `data:` URL.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { MessageChannel, receiveMessageOnPort, Worker } from "node:worker_threads";

// The names Svelte's own tools look for, the first found winning
export const CONFIG_NAMES = ["js", "cjs", "mjs", "ts", "cts", "mts"].map(extension => `svelte.config.${extension}`);
/** What stands for a function among the arguments of a compiler option that runs in the settings' thread. */
export const HASH_ARGUMENT = "$$svelteHash";
/** The thread's script: beside this file, or in the variable `web-hot` hands it over in. */
const WORKER = process.env.WEB_HOT_SETTINGS_WORKER
  ? new URL(`data:text/javascript,${encodeURIComponent(process.env.WEB_HOT_SETTINGS_WORKER)}`)
  : new URL("./settings-worker.mjs", import.meta.url);
/** What has Svelte's compiler read the latest JavaScript, for the thread: beside this file, or in a variable too. */
const SYNTAX = process.env.WEB_HOT_SYNTAX
  ? `data:text/javascript,${encodeURIComponent(process.env.WEB_HOT_SYNTAX)}`
  : new URL("./svelte-syntax.mjs", import.meta.url).href;
/** How long a caller that cannot wait asynchronously waits for the settings' thread. */
const SYNC_TIMEOUT_MILLISECONDS = 60_000;

function isInstalled(file) {
  return file.split(path.sep).includes("node_modules");
}

function stampOf({ size, mtimeMs }) {
  return `${size}:${mtimeMs}`;
}

/** What a file held, or for one of an installed package, of which there may be hundreds, when it was written. */
export function digest(file) {
  try {
    if (isInstalled(file)) {
      return stampOf(statSync(file));
    }

    return createHash("sha1").update(readFileSync(file)).digest("base64");
  } catch {
    // A file that is not there is a state of its own: one that appears differs from it
    return "";
  }
}

/** Whether a file differs from what `loaded` saw of it, asking about the installed ones all at once. */
async function hasChanged(loaded) {
  const differences = await Promise.all(
    [...loaded].map(async ([file, seen]) => {
      const now = isInstalled(file) ? await stat(file).then(stampOf, () => "") : digest(file);
      return now !== seen;
    })
  );
  return differences.includes(true);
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

/**
 * What a compiler says is wrong with the file `id`, with the lines it is in, and where that is: in Svelte's `start`, or
 * in the `loc` of Vite and PostCSS, which may be a place in another file.
 */
export function describeError({ error, id }) {
  const message = error instanceof Error ? error.message : String(error);
  const { line, column, file } = error?.start ?? error?.loc ?? {};
  const isHere = line !== undefined && (file === undefined || file.replaceAll("\\", "/") === id);
  return {
    error: [message, error?.frame].filter(Boolean).join("\n"),
    position: isHere ? `${line}:${column}` : undefined
  };
}

/** An argument with each function among its properties replaced, or each stand-in made the function again. */
export function mapProperties({ argument, map }) {
  const isObject = argument !== null && typeof argument === "object";
  return isObject ? Object.fromEntries(Object.entries(argument).map(([key, value]) => [key, map(value)])) : argument;
}

/** Posts a message and blocks until the thread answers it. */
function askSync({ worker, message }) {
  const { port1, port2 } = new MessageChannel();
  const signal = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  worker.postMessage(
    {
      ...message,
      port: port2,
      signal
    },
    [port2]
  );
  Atomics.wait(signal, 0, 0, SYNC_TIMEOUT_MILLISECONDS);
  const answered = receiveMessageOnPort(port1);
  port1.close();

  if (!answered) {
    throw new Error("the Svelte settings did not answer");
  }

  return answered.message;
}

/** A function among the compiler options, as one this thread can call. */
function proxyOption({ worker, name }) {
  return (...args) => {
    const portable = args.map(argument =>
      mapProperties({
        argument,
        map: value => (typeof value === "function" ? HASH_ARGUMENT : value)
      })
    );
    const { value, error } = askSync({
      worker,
      message: {
        invocation: {
          name,
          args: portable
        }
      }
    });
    if (error !== undefined) {
      throw new Error(`compilerOptions.${name}: ${error}`);
    }

    return value;
  };
}

function startWorker({ root, pages, transform, candidates }) {
  const worker = new Worker(WORKER, {
    workerData: {
      shared: import.meta.url,
      syntax: SYNTAX,
      svelteSettingsRoot: root,
      pages,
      transform
    },
    execArgv: ["--disable-warning=ExperimentalWarning"]
  });
  const pending = new Map();
  const state = {
    /** What the worker's settings were read from, as it was then. */
    loaded: new Map(candidates.map(file => [file, digest(file)])),
    /** Those files as a watcher spells them, each resolved once: with a bundler loaded there are hundreds. */
    spelled: new Set(spellAll(candidates)),
    isRetired: false,
    isDead: false,
    lastRequest: 0
  };

  function settle() {
    if (pending.size > 0) {
      return;
    }

    if (state.isRetired) {
      // After whoever was just answered has compiled with the functions of this thread
      setImmediate(() => worker.terminate());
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

  function remember(reply) {
    for (const [file, seen] of reply.loaded) {
      state.loaded.set(file, seen);
    }

    for (const file of spellAll(reply.loaded.map(([file]) => file))) {
      state.spelled.add(file);
    }
  }

  worker.on("message", reply => {
    remember(reply);
    pending.get(reply.requestId)?.resolve(reply);
    pending.delete(reply.requestId);
    settle();
  });
  worker.on("error", fail);
  worker.on("exit", () => fail(new Error("the Svelte settings stopped their thread")));
  worker.unref();

  return {
    state,
    askSync(job) {
      const reply = askSync({
        worker,
        message: {
          job
        }
      });
      remember(reply);
      return reply;
    },
    proxy: name =>
      proxyOption({
        worker,
        name
      }),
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
 * The settings of the project in `root`, current at every call. `transform` is the file of the project's transform
 * of files that are no component, and `pages` the folder a Vite config of the pages alone may be in.
 *
 * @example
 *   const settings = createSvelteSettings({ root });
 *   const { code, compilerOptions, inputs, error } = await settings.process({ id, source });
 */
export function createSvelteSettings({ root, pages, transform }) {
  const candidates = CONFIG_NAMES.map(name => path.join(root, name));
  let running;

  /** The running worker, or a new one when `checked`, the one asked about, is no longer current. */
  function replaced({ checked, isStale }) {
    const isRetiring = isStale && running === checked;
    if (isRetiring) {
      running.retire();
      running = undefined;
    }

    running ??= startWorker({
      root,
      pages,
      transform,
      candidates
    });
    return running;
  }

  async function current() {
    const checked = running;
    const isStale = checked && (checked.state.isDead || (await hasChanged(checked.state.loaded)));
    return replaced({
      checked,
      isStale
    });
  }

  function currentSync() {
    const isStale =
      running && (running.state.isDead || [...running.state.loaded].some(([file, seen]) => digest(file) !== seen));
    return replaced({
      checked: running,
      isStale
    });
  }

  function answerOf({ worker, reply: { answer, dependencies } }) {
    const { functions = [], ...made } = answer;
    for (const name of functions) {
      made.compilerOptions[name] = worker.proxy(name);
    }

    return {
      ...made,
      inputs: [...new Set([...worker.state.spelled, ...spellAll(dependencies)])]
    };
  }

  return {
    hasConfig: () => candidates.some(file => existsSync(file)),
    /** The files whose appearing gives the project settings. */
    configCandidates: () => spellAll(candidates),
    /** `inputs` of the answer are the other files it was made from: an edit of one calls for another call. */
    async process(job) {
      const worker = await current();
      const reply = await worker.ask(job);
      return answerOf({
        worker,
        reply
      });
    },
    /** As `process`, for a caller that cannot wait asynchronously, such as a module hook. */
    processSync(job) {
      const worker = currentSync();
      return answerOf({
        worker,
        reply: worker.askSync(job)
      });
    }
  };
}
