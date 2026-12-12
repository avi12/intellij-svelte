import { embedSurfaceId } from "#src/protocol/areas/editor/embeds.js";

import type { HostMirror, Placement } from "./mirror.ts";

// An embed outlives the run that mounted it: the next run's `mountEmbed` for the same place takes it over, with its
// widgets, instead of the host removing one block and adding another.

/** Where the names start for an embed whose own name a kept one holds; no run mounts this many. */
const FIRST_SPARE_NAME = 1_000_000;

function isSameKind({ left, right }: { left: Placement; right: Placement }) {
  return (
    left.path === right.path &&
    Boolean(left.isSticky) === Boolean(right.isSticky) &&
    Boolean(left.isSelfScrolling) === Boolean(right.isSelfScrolling)
  );
}

/** The embeds the host shows, and the names the running plugin and the host have for their surfaces. */
export function createKeptEmbeds(mirror: HostMirror) {
  const { embeds } = mirror;
  /** The embeds of an earlier run that this one has not mounted yet. */
  const unclaimed = new Set<number>();
  const hostNames = new Map<string, string>();
  const appNames = new Map<string, string>();
  let spare = FIRST_SPARE_NAME;

  function isTaken(surface: string) {
    return [...embeds.values()].some(embed => embed.surface === surface);
  }

  function name({ app, host }: { app: string; host: string }) {
    hostNames.set(app, host);
    appNames.set(host, app);
  }

  return {
    hostName: (surface: string) => hostNames.get(surface) ?? surface,
    appName: (surface: string) => appNames.get(surface) ?? surface,
    /** Whether the surface is an embed no part of the running plugin knows of. */
    isOrphan: (surface: string) => [...unclaimed].some(id => embeds.get(id)?.surface === surface),
    restart() {
      hostNames.clear();
      appNames.clear();
      unclaimed.clear();
      for (const id of embeds.keys()) {
        unclaimed.add(id);
      }
    },
    /**
     * Takes over the embed that sits where `placement` asks for one, preferring the same line.
     *
     * @returns Its id, the host's name of its surface and where it sat, or nothing when a new one is needed.
     */
    claim({ surface, placement }: { surface: string; placement: Placement }) {
      const matches = [...unclaimed].flatMap(embedId => {
        const embed = embeds.get(embedId);
        const isMatch =
          embed !== undefined &&
          isSameKind({
            left: embed.placement,
            right: placement
          });
        return isMatch
          ? [
              {
                embedId,
                ...embed
              }
            ]
          : [];
      });
      const found = matches.find(match => match.placement.afterLine === placement.afterLine) ?? matches[0];
      if (found) {
        unclaimed.delete(found.embedId);
        name({
          app: surface,
          host: found.surface
        });
        embeds.set(found.embedId, {
          surface: found.surface,
          placement
        });
      }

      return found;
    },
    /** The name the host is to know a new embed's surface by: its own, unless a kept embed has it. */
    reserve(surface: string) {
      if (!isTaken(surface)) {
        return surface;
      }

      const host = embedSurfaceId(spare);
      spare += 1;
      name({
        app: surface,
        host
      });
      return host;
    },
    /** Removes and returns the embeds the running plugin never mounted again. */
    takeUnclaimed() {
      const left = [...unclaimed].flatMap(embedId => {
        const embed = embeds.get(embedId);
        embeds.delete(embedId);
        return embed
          ? [
              {
                embedId,
                ...embed
              }
            ]
          : [];
      });
      unclaimed.clear();
      return left;
    },
    remove(embedId: number) {
      embeds.delete(embedId);
      unclaimed.delete(embedId);
    },
    /** The host closed a surface, with its embed when it had one. */
    closed(surface: string) {
      for (const [id, embed] of embeds) {
        if (embed.surface === surface) {
          embeds.delete(id);
          unclaimed.delete(id);
        }
      }
    }
  };
}
