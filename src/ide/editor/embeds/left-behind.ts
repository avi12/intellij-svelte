// A hot update that disposes a module can leave a sticky embed behind: its owner is gone but never disposed it, and the
// code that takes its place mounts the same card again, over the old one. So the new mount takes the old one's place.

declare global {
  /** On `globalThis`: a hot swap can hold two copies of this package, and both count the same updates. */
  var intellijSvelteHotTeardowns: number | undefined;
  /** The sticky embeds that are up, shared by the copies too: the new one removes what the old one mounted. */
  var intellijSvelteStickyEmbeds: Set<StickyEmbed> | undefined;
}

/** What makes two sticky embeds the same card. */
interface Card {
  component: unknown;
  path: string;
  isSelfScrolling: boolean;
}

type StickyEmbed = Card & {
  /** How many hot updates had disposed modules when it was mounted. */
  teardowns: number;
  replace: () => unknown;
};

function mounted() {
  globalThis.intellijSvelteStickyEmbeds ??= new Set();
  return globalThis.intellijSvelteStickyEmbeds;
}

/**
 * How many hot updates have disposed modules so far.
 *
 * @example
 *   const before = teardowns();
 */
export function teardowns() {
  return globalThis.intellijSvelteHotTeardowns ?? 0;
}

/**
 * Says that a hot update is about to dispose modules, so the embeds up now may have lost their owner.
 *
 * @example
 *   countHotTeardown();
 */
export function countHotTeardown() {
  globalThis.intellijSvelteHotTeardowns = teardowns() + 1;
}

/** A component's file, which every version of it shares; Svelte's development build records it on the function. */
function identityOf(component: unknown) {
  if (typeof component !== "function") {
    return component;
  }

  const key = Object.getOwnPropertySymbols(component).find(symbol => symbol.description === "filename");
  const file: unknown = key && Object.getOwnPropertyDescriptor(component, key)?.value;
  return file ?? component;
}

/**
 * Remembers a sticky embed that is up. `replace` removes it when the same card is mounted after a hot update.
 *
 * @param card - The card, `replace`, and the `teardowns()` read when its mount began: an update that came while the IDE
 *   was placing it left it behind too.
 * @returns The entry, whose `path` follows the embed, and `forget` for when it goes.
 * @example
 *   const kept = keepSticky({ component, path, isSelfScrolling: false, teardowns: before, replace });
 */
export function keepSticky({ component, ...card }: Omit<StickyEmbed, "component"> & Pick<Card, "component">) {
  const entry: StickyEmbed = {
    ...card,
    component: identityOf(component)
  };
  mounted().add(entry);
  return {
    entry,
    forget: () => mounted().delete(entry)
  };
}

/**
 * Removes the same card as this one if it was mounted before a hot update that disposed modules.
 *
 * @example
 *   await replaceLeftBehind({ component, path, isSelfScrolling: false });
 */
export async function replaceLeftBehind({ component, path, isSelfScrolling }: Card) {
  const identity = identityOf(component);
  const now = teardowns();
  const leftBehind = [...mounted()].filter(embed => {
    const isSameCard = embed.component === identity && embed.path === path && embed.isSelfScrolling === isSelfScrolling;
    const isOlder = embed.teardowns < now;
    return isSameCard && isOlder;
  });
  for (const embed of leftBehind) {
    mounted().delete(embed);
  }

  await Promise.all(leftBehind.map(embed => embed.replace()));
}
