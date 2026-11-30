import type { Adapter } from "#src/extensions/shape/adapters.js";

import type { Surface, SurfaceMember } from "./surface.ts";

// A TypeScript object has one function per name, the JVM may have several: the
// methods a point's extension can give are one member per name.

/** The names an extension may implement, each with the one JVM method it stands for. */
export interface Exposed {
  readonly members: ReadonlyMap<string, SurfaceMember>;
  /** Names with several abstract overloads, which one function cannot implement. */
  readonly ambiguous: readonly string[];
}

function preferred(candidates: readonly SurfaceMember[]) {
  const ranked = candidates.toSorted(
    (first, second) =>
      Number(second.isAbstract) - Number(first.isAbstract) ||
      Number(first.isRetired) - Number(second.isRetired) ||
      first.parameters.length - second.parameters.length
  );
  return ranked[0];
}

/**
 * Picks the method each name stands for: the abstract one, else a current one,
 * else the one with the fewest parameters.
 *
 * @param options - The surface and the adapter of the base type, whose replaced methods are left out.
 * @returns One member per name.
 */
export function exposeMembers({ surface, adapter }: { surface: Surface; adapter: Adapter | undefined }) {
  const replaced = new Set(adapter?.replaces);
  const byName = Map.groupBy(
    surface.members.filter(member => !replaced.has(member.name)),
    ({ name }) => name
  );
  const members = new Map<string, SurfaceMember>();
  const ambiguous: string[] = [];
  for (const [name, candidates] of byName) {
    const chosen = preferred(candidates);
    if (chosen === undefined) {
      continue;
    }

    members.set(name, chosen);

    if (candidates.filter(candidate => candidate.isAbstract).length > 1) {
      ambiguous.push(name);
    }
  }

  const exposed: Exposed = {
    members,
    ambiguous
  };
  return exposed;
}
