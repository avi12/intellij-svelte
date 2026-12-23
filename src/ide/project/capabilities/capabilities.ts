import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { CapabilityState } from "#src/protocol/areas/project/capabilities.js";
import { CapabilitiesMessageType } from "#src/protocol/areas/project/capabilities.js";
import type { IdeLink } from "#src/protocol/link.js";
import type { Capability } from "#src/protocol/names/capability.js";

type CapabilityListener = (isAvailable: boolean) => void;

/** What is known of one capability over one link, and who hears of a change. */
interface CapabilityReports {
  readonly listeners: Set<CapabilityListener>;
  newest: CapabilityState | null;
}

declare global {
  /**
   * What is known of the capabilities, by link and then by name. On the global object for the reason the link itself is
   * (`connection.ts`): the copy of this module `runPlugin` hands the host's reports to need not be the one the plugin
   * listens with.
   */
  var intellijSvelteCapabilityReports: WeakMap<IdeLink, Map<Capability, CapabilityReports>> | undefined;
}

function reportsOf({ link, capability }: { link: IdeLink; capability: Capability }) {
  globalThis.intellijSvelteCapabilityReports ??= new WeakMap();
  const known = globalThis.intellijSvelteCapabilityReports.get(link) ?? new Map<Capability, CapabilityReports>();
  globalThis.intellijSvelteCapabilityReports.set(link, known);
  const reports = known.get(capability) ?? {
    listeners: new Set(),
    newest: null
  };
  known.set(capability, reports);
  return reports;
}

/** Keeps the later of the state known so far and `state`, since an answer and a report can pass each other. */
function keepNewest({ reports, state }: { reports: CapabilityReports; state: CapabilityState }) {
  const { newest } = reports;
  const isOutdated = newest !== null && newest.revision > state.revision;
  if (isOutdated) {
    return newest;
  }

  reports.newest = state;
  return state;
}

/**
 * Takes the host's report that the project got a capability or lost it, and tells whoever listens. A report a later
 * state overtook tells nobody.
 *
 * @param report - The link it came over, and the state it carries.
 */
export function receiveCapabilityState({ link, state }: { link: IdeLink; state: CapabilityState }) {
  const reports = reportsOf({
    link,
    capability: state.capability
  });
  const isOutdated =
    keepNewest({
      reports,
      state
    }) !== state;
  if (isOutdated) {
    return;
  }

  for (const listener of reports.listeners) {
    listener(state.isAvailable);
  }
}

/**
 * Whether the project has something now: its `"index"`, the IDE's `"browser"` or its `"terminal"`. An IDE may come
 * without one, and a project may stay without an index for as long as it is open, so what works without it should not
 * wait for it.
 *
 * @example
 * if (!(await hasCapability("index"))) return searchOpenFiles(text);
 * const canShowPage = await hasCapability(Capability.BROWSER);
 *
 * @param capability - One of `Capability`, or its name.
 * @returns Whether calls that take it work now; without it they reject with `CapabilityUnavailableError`.
 * @see https://plugins.jetbrains.com/docs/intellij/indexing-and-psi-stubs.html#dumb-mode
 */
export async function hasCapability(capability: Capability) {
  const link = ideLink();
  const state = await link.sendMessage(CapabilitiesMessageType.READ_CAPABILITY, { capability });
  return keepNewest({
    reports: reportsOf({
      link,
      capability
    }),
    state
  }).isAvailable;
}

/**
 * Hears the project getting a capability or losing it, such as its index while the IDE builds it again. For what is
 * true already, ask `hasCapability` after calling this, so no change falls between the two.
 *
 * @example
 * const stop = onCapabilityChanged("index", isReady => setStatusBarMessage(isReady ? "Search is ready" : "Indexing"));
 * stop();
 *
 * @param capability - One of `Capability`, or its name.
 * @param listener - Gets whether the project has it now.
 * @returns What stops the listening.
 */
export function onCapabilityChanged(capability: Capability, listener: (isAvailable: boolean) => void) {
  const { listeners } = reportsOf({
    link: ideLink(),
    capability
  });
  // Its own entry, so one function given twice is heard twice and stopped one at a time
  function heard(isAvailable: boolean) {
    listener(isAvailable);
  }

  listeners.add(heard);
  const letGo = holdUntilStop(stop);

  function stop() {
    letGo();
    listeners.delete(heard);
  }

  return stop;
}
