// The browser side of `web-hot`: runs a page's entry module, and swaps modules in as the server says. The page is
// never reloaded: what cannot be swapped runs again from the entry, in the page as it is.
import { releaseMessages } from "./held-messages.js";
import { arrangeStyles, putStyle } from "./styles.js";

const records = new Map();
/** While modules of a command run: what they register, which counts only if all run, and what takes back the rest. */
let staging;
const listeners = new Map();
const OPEN_POPOVERS = "[popover]:popover-open";
const RECONNECT_MILLISECONDS = 500;
let origin = "";
let page = 0;
let instance;
/** The id of the page's module. */
let entry;
/** Commands and reports go one after another, as the server counts on. */
let work = Promise.resolve();
let reports = Promise.resolve();

function report(message) {
  const body = JSON.stringify({
    page,
    report: message
  });
  reports = reports
    .then(() =>
      fetch(`${origin}/@web-hot/message`, {
        method: "POST",
        body
      })
    )
    .catch(error => console.warn("web-hot: the server did not take a report", error));
  return reports;
}

function emit(event) {
  for (const listener of listeners.get(event) ?? []) {
    listener();
  }
}

/** The module id a served URL stands for, the import's query included. */
function idOf(url) {
  const [, path] = /\/@m\/\d+\/([^?]*)/.exec(url) ?? [];
  if (path === undefined) {
    return url;
  }

  const [, query] = /[?&]q=([^&]*)/.exec(url) ?? [];
  const asked = query === undefined ? "" : `?${decodeURIComponent(query)}`;
  return `${decodeURIComponent(path)}${asked}`;
}

function emptyRecord(data) {
  return {
    self: [],
    dependencies: new Map(),
    disposers: [],
    /** The ids the module imports, in order, and those it may import later. */
    imports: [],
    loads: [],
    data
  };
}

function recordOf(id) {
  let record = records.get(id);
  if (!record) {
    record = emptyRecord({});
    records.set(id, record);
  }

  return record;
}

/** The record a module that runs now registers in. */
function recordForRun(id) {
  if (!staging) {
    return recordOf(id);
  }

  const record = emptyRecord(recordOf(id).data);
  staging.records.set(id, record);
  return record;
}

/** `import.meta.hot` of the module `id`, which has the static imports `imports` and the dynamic ones `loads`. */
function createHot({ id, imports, loads }) {
  const record = recordForRun(id);
  Object.assign(record, {
    imports,
    loads
  });

  function acceptDependencies({ urls, callback }) {
    const dependencies = [urls].flat();
    for (const [index, url] of dependencies.entries()) {
      const dependency = idOf(url);
      record.dependencies.set(dependency, module => {
        const modules = dependencies.map((_, other) => (other === index ? module : undefined));
        return callback?.(Array.isArray(urls) ? modules : module);
      });
      void report({
        type: "accepts",
        id,
        dependency
      });
    }
  }

  return {
    get data() {
      return record.data;
    },
    accept(first, second) {
      if (first !== undefined && typeof first !== "function") {
        acceptDependencies({
          urls: first,
          callback: second
        });
        return;
      }

      record.self.push(first ?? (() => {}));
      void report({
        type: "accepts",
        id,
        dependency: null
      });
    },
    dispose(callback) {
      record.disposers.push(callback);
    },
    invalidate() {
      void report({
        type: "invalidate",
        id
      });
    },
    on(event, listener) {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
    }
  };
}

function updateStyle(id, css) {
  const takeBack = putStyle({
    id,
    css
  });
  staging?.undo.push(takeBack);
}

/** The one `CSSStyleSheet` of a module, which holds the newest text for whatever adopted it. */
function updateSheet(hot, css) {
  const { data } = hot;
  const before = data.css ?? "";
  data.sheet ??= new CSSStyleSheet();
  data.sheet.replaceSync(css);
  data.css = css;
  staging?.undo.push(() => {
    data.sheet.replaceSync(before);
    data.css = before;
  });
  return data.sheet;
}

/** Runs the dispose callbacks of the modules about to be replaced, and forgets what they accepted. */
async function retire(ids) {
  for (const id of ids) {
    const record = records.get(id);
    if (!record) {
      continue;
    }

    for (const dispose of record.disposers.splice(0)) {
      await dispose(record.data);
    }

    record.self = [];
    record.dependencies.clear();
  }
}

/** What names a popover across an update, which builds its component again, under a new id. */
function popoverName(popover) {
  return popover.getAttribute("aria-label") ?? popover.id;
}

/** An update builds the component it changes again, closed: what was open is opened again. */
function reopenPopovers(open) {
  requestAnimationFrame(() => {
    for (const popover of document.querySelectorAll("[popover]")) {
      const isClosed = open.has(popoverName(popover)) && !popover.matches(":popover-open");
      if (isClosed) {
        popover.showPopover();
      }
    }
  });
}

/**
 * Retires the modules `ids` and runs their new code with `load`, all or nothing: when any of it fails to run, what ran
 * before keeps its callbacks, its styles and what it mounted, so it takes the next update as if this one never came.
 */
async function replace({ ids, load }) {
  const before = ids.map(id => {
    const record = recordOf(id);
    return [
      record,
      {
        self: [...record.self],
        dependencies: new Map(record.dependencies),
        disposers: [...record.disposers],
        imports: record.imports,
        loads: record.loads
      }
    ];
  });
  const staged = {
    records: new Map(),
    undo: []
  };
  let loaded;
  try {
    await retire(ids);
    staging = staged;
    loaded = await load();
  } catch (error) {
    for (const takeBack of staged.undo.reverse()) {
      takeBack();
    }

    for (const [record, kept] of before) {
      Object.assign(record, kept);
    }

    globalThis.webHotKeepStale?.();
    throw error;
  } finally {
    staging = undefined;
  }

  for (const [id, record] of staged.records) {
    records.set(id, record);
  }

  return loaded;
}

async function update({ boundaries, invalidated }) {
  // Taken before the old versions are retired: their callbacks answer for the new code
  const waiting = boundaries.map(boundary => {
    const record = recordOf(boundary.acceptedBy);
    const isOwn = boundary.acceptedBy === boundary.id;
    const callbacks = isOwn ? [...record.self] : [record.dependencies.get(boundary.id)].filter(Boolean);
    return {
      ...boundary,
      callbacks
    };
  });
  // A module that only accepts a dependency keeps running, with what it accepted
  const keeping = new Set(boundaries.map(boundary => boundary.acceptedBy).filter(id => !invalidated.includes(id)));
  // Every boundary runs before any of them is told, so one that fails leaves all of them as they were
  const modules = await replace({
    ids: invalidated.filter(id => !keeping.has(id)),
    async load() {
      const loaded = [];
      for (const { url } of waiting) {
        loaded.push(await import(`${origin}${url}`));
      }

      return loaded;
    }
  });
  for (const [index, { callbacks }] of waiting.entries()) {
    for (const callback of callbacks) {
      await callback(modules[index]);
    }
  }
}

function restart({ invalidated, entry: url }) {
  entry = idOf(url);
  return replace({
    ids: invalidated,
    load: () => import(`${origin}${url}`)
  });
}

/** What a run that succeeded leaves to do. */
function settle() {
  arrangeStyles({
    entry,
    importsOf: id => records.get(id)?.imports ?? [],
    loadsOf: id => records.get(id)?.loads ?? []
  });
  globalThis.webHotApplyComponents?.();
  globalThis.webHotDropStale?.();
}

function command(message) {
  work = work.then(async () => {
    const open = new Set([...document.querySelectorAll(OPEN_POPOVERS)].map(popoverName));
    emit("web-hot:beforeUpdate");
    try {
      await (message.type === "update" ? update(message) : restart(message));
      settle();
      reopenPopovers(open);
      emit("web-hot:afterUpdate");
      await report({
        type: "applied",
        isOk: true,
        message: null
      });
    } catch (error) {
      console.error("web-hot: the update is pending until it runs; the page keeps what ran before", error);
      await report({
        type: "applied",
        isOk: false,
        message: String(error)
      });
    }
  });
}

/** The query parameter that makes the browser fetch a public file again. */
const FRESH = "web-hot-fresh";
const URL_ATTRIBUTES = ["src", "href", "poster", "data"];
const CSS_URL = /url\(\s*(["']?)([^"')]+)\1\s*\)/g;
let refreshes = 0;

/** `written` made a new URL when it names the public file at `path`, else as it was. */
function freshened({ written, path }) {
  const url = URL.parse(written, `${origin}/`);
  const isNamed = url?.origin === origin && decodeURIComponent(url.pathname) === `/${path}`;
  if (!isNamed) {
    return written;
  }

  url.searchParams.set(FRESH, refreshes);
  return url.href;
}

function freshenedCss({ css, path }) {
  return css.replace(CSS_URL, (found, _quote, written) => {
    const url = freshened({
      written,
      path
    });
    return url === written ? found : `url("${url}")`;
  });
}

function assign({ target, property, value }) {
  if (target[property] !== value) {
    target[property] = value;
  }
}

/** Fetches a changed public file again wherever the page shows it: the page itself stays. */
function refreshPublic({ path }) {
  refreshes += 1;
  for (const element of document.querySelectorAll("*")) {
    for (const name of URL_ATTRIBUTES) {
      const written = element.getAttribute(name);
      if (written === null) {
        continue;
      }

      const url = freshened({
        written,
        path
      });
      if (url !== written) {
        element.setAttribute(name, url);
      }
    }

    const inline = element.getAttribute("style");
    if (inline !== null) {
      const css = freshenedCss({
        css: inline,
        path
      });
      if (css !== inline) {
        element.setAttribute("style", css);
      }
    }

    if (element instanceof HTMLStyleElement) {
      assign({
        target: element,
        property: "textContent",
        value: freshenedCss({
          css: element.textContent,
          path
        })
      });
    }
  }
}

/** The first connection runs the entry; one to a server started again runs it anew. */
function greet(hello) {
  if (instance === hello.instance) {
    return;
  }

  const isAgain = instance !== undefined;
  instance = hello.instance;
  page = hello.page;
  work = work.then(async () => {
    try {
      await restart({
        invalidated: isAgain ? [...records.keys()] : [],
        entry: hello.entry
      });
      settle();
    } catch (error) {
      console.error("web-hot: the page did not start; the next change starts it", error);
      await report({ type: "broken" });
    } finally {
      releaseMessages();
    }
  });
}

/**
 * Takes what the server says over the event stream at `url`. A browser tries a lost stream again by itself, but a
 * webview may end it for good while its server starts anew, so that one is opened again here.
 */
function listen(url) {
  const events = new EventSource(url);
  events.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.type === "hello") {
      greet(message);
    } else if (message.type === "public") {
      refreshPublic(message);
    } else {
      command(message);
    }
  });
  events.addEventListener("error", () => {
    const isOver = events.readyState === EventSource.CLOSED;
    if (isOver) {
      setTimeout(listen, RECONNECT_MILLISECONDS, url);
    }
  });
}

/** Runs the page whose script is at `path`, from the server the bootstrap at `url` came from. */
export function start({ url, path }) {
  if (globalThis.webHot) {
    return;
  }

  origin = new URL(url).origin;
  globalThis.webHot = createHot;
  globalThis.webHotStyle = updateStyle;
  globalThis.webHotSheet = updateSheet;
  listen(`${origin}/@web-hot/events?path=${encodeURIComponent(path)}`);
}
