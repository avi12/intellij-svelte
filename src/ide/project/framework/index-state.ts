import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { IndexState } from "#src/protocol/areas/navigation/indexes.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import type { IdeLink } from "#src/protocol/link.js";

type StateListener = (hasIndex: boolean) => void;

/** What is known of the index over one link, and who hears of a change. */
interface IndexReports {
  readonly listeners: Set<StateListener>;
  newest: IndexState | null;
}

declare global {
  /**
   * What is known of the index, by link. On the global object for the reason the link itself is (`connection.ts`): the
   * copy of this module `runPlugin` hands the host's reports to need not be the one the plugin listens with.
   */
  var intellijSvelteIndexReports: WeakMap<IdeLink, IndexReports> | undefined;
}

function reportsOver(link: IdeLink) {
  globalThis.intellijSvelteIndexReports ??= new WeakMap();
  const reports = globalThis.intellijSvelteIndexReports.get(link) ?? {
    listeners: new Set(),
    newest: null
  };
  globalThis.intellijSvelteIndexReports.set(link, reports);
  return reports;
}

/** Keeps the later of the state known so far and `state`, since an answer and a report can pass each other. */
function keepNewest({ reports, state }: { reports: IndexReports; state: IndexState }) {
  const { newest } = reports;
  const isOutdated = newest !== null && newest.revision > state.revision;
  if (isOutdated) {
    return newest;
  }

  reports.newest = state;
  return state;
}

/**
 * Takes the host's report that the project got its index or lost it, and tells whoever listens. A report a later state
 * overtook tells nobody.
 *
 * @param report - The link it came over, and the state it carries.
 */
export function receiveIndexState({ link, state }: { link: IdeLink; state: IndexState }) {
  const reports = reportsOver(link);
  const isOutdated =
    keepNewest({
      reports,
      state
    }) !== state;
  if (isOutdated) {
    return;
  }

  for (const listener of reports.listeners) {
    listener(state.hasIndex);
  }
}

/**
 * Whether the project has an index now. While the IDE builds one there is none, and a project may stay without one for
 * as long as it is open, so what works without an index should not wait for it.
 *
 * @example
 * if (!(await hasIndex())) return searchOpenFiles(text);
 *
 * @returns Whether `queryIndex` and `allIndexKeys` have something to read.
 * @see https://plugins.jetbrains.com/docs/intellij/indexing-and-psi-stubs.html#dumb-mode
 */
export async function hasIndex() {
  const link = ideLink();
  const state = await link.sendMessage(IndexesMessageType.READ_INDEX_STATE);
  return keepNewest({
    reports: reportsOver(link),
    state
  }).hasIndex;
}

/**
 * Hears the project getting its index, or losing it while the IDE builds it again. For what is true already, ask
 * `hasIndex` after calling this, so no change falls between the two.
 *
 * @param listener - Gets whether the project has an index now.
 * @returns What stops the listening.
 * @example
 * const stop = onIndexStateChanged(hasIndex => setStatusBarMessage(hasIndex ? "Search is ready" : "Indexing"));
 * stop();
 */
export function onIndexStateChanged(listener: (hasIndex: boolean) => void) {
  const { listeners } = reportsOver(ideLink());
  // Its own entry, so one function given twice is heard twice and stopped one at a time
  function heard(isPresent: boolean) {
    listener(isPresent);
  }

  listeners.add(heard);
  const letGo = holdUntilStop(stop);

  function stop() {
    letGo();
    listeners.delete(heard);
  }

  return stop;
}
