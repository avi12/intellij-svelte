import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { NodePlatform } from "#src/lib/node-platform.js";
import { IDE_HOME_VARIABLE } from "#src/metadata/loader.js";

const PRODUCT_INFO = "product-info.json";
const MACOS_PRODUCT_INFO = path.join("Contents", "Resources", PRODUCT_INFO);
const FALLBACK_VARIABLE = "WEBSTORM_HOME";
/** The products to build against, best first; any other IDE that has a product-info.json comes after them. */
const PREFERRED_PRODUCTS = ["WebStorm", "IntelliJ IDEA", "PhpStorm", "PyCharm", "GoLand", "RubyMine"] as const;
const TOOLBOX_DEPTH = 3;

const productInfoSchema = z.object({
  name: z.string(),
  buildNumber: z.string(),
  dataDirectoryName: z.string().optional()
});

/** An IDE found on this machine. */
export interface FoundIde {
  home: string;
  name: string;
  buildNumber: string;
}

/** The folders that hold IDE installs: each one's children are IDEs, or, for the Toolbox, three levels down. */
export interface InstallRoots {
  flat: readonly string[];
  toolbox: readonly string[];
}

function readProductInfo(file: string) {
  try {
    return productInfoSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return undefined;
  }
}

function productInfo(home: string) {
  for (const relative of [PRODUCT_INFO, MACOS_PRODUCT_INFO]) {
    const file = path.join(home, relative);
    const info = existsSync(file) ? readProductInfo(file) : undefined;
    if (info?.success) {
      return info.data;
    }
  }

  return undefined;
}

function readIde(home: string) {
  const info = productInfo(home);
  return info === undefined
    ? undefined
    : ({
        home,
        name: info.name,
        buildNumber: info.buildNumber
      } satisfies FoundIde);
}

/** What the IDE at `home` names its user folders (`WebStorm2026.2`), when it is an IDE that says. */
export function ideDataDirectory(home: string) {
  return productInfo(home)?.dataDirectoryName;
}

function childFolders(folder: string) {
  try {
    return readdirSync(folder, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => path.join(folder, entry.name));
  } catch {
    return [];
  }
}

function descendants({ folder, depth }: { folder: string; depth: number }) {
  let level = [folder];
  for (let step = 0; step < depth; step++) {
    level = level.flatMap(childFolders);
  }

  return level;
}

/**
 * The folders that hold IDE installs on this OS: the installers' defaults and the JetBrains Toolbox.
 *
 * @param options - The OS, the home folder and the environment, which tests replace.
 */
function installRoots({
  platform = process.platform,
  home = homedir(),
  env = process.env
}: {
  platform?: NodeJS.Platform;
  home?: string;
  env?: NodeJS.ProcessEnv;
} = {}) {
  if (platform === NodePlatform.WINDOWS) {
    const programs = env["LOCALAPPDATA"] ?? path.join(home, "AppData", "Local");
    return {
      flat: [path.join(programs, "Programs"), path.join(env["ProgramFiles"] ?? "C:\\Program Files", "JetBrains")],
      toolbox: [path.join(programs, "JetBrains", "Toolbox", "apps")]
    };
  }

  if (platform === NodePlatform.MAC) {
    return {
      flat: ["/Applications", path.join(home, "Applications")],
      toolbox: [path.join(home, "Library", "Application Support", "JetBrains", "Toolbox", "apps")]
    };
  }

  return {
    flat: ["/opt", "/usr/local", path.join(home, "opt")],
    toolbox: [path.join(home, ".local", "share", "JetBrains", "Toolbox", "apps")]
  };
}

/** Every IDE under the install roots, found by its `product-info.json`. */
export function findIdes(roots: InstallRoots = installRoots()) {
  const homes = [
    ...roots.flat.flatMap(childFolders),
    ...roots.toolbox.flatMap(folder =>
      descendants({
        folder,
        depth: TOOLBOX_DEPTH
      })
    )
  ];
  return homes.map(readIde).filter(ide => ide !== undefined);
}

function productRank(name: string) {
  const rank = PREFERRED_PRODUCTS.findIndex(product => name.startsWith(product));
  return rank === -1 ? PREFERRED_PRODUCTS.length : rank;
}

function compareBuilds({ first, second }: { first: string; second: string }) {
  const left = first.split(/[.-]/).map(Number);
  const right = second.split(/[.-]/).map(Number);
  for (const [index, part] of left.entries()) {
    const difference = part - (right[index] ?? 0);
    if (difference !== 0 && !Number.isNaN(difference)) {
      return difference;
    }
  }

  return 0;
}

/** The best IDE to build against: a preferred product over another, and the newest build of a product. */
export function pickIde(ides: readonly FoundIde[]) {
  return ides.toSorted(
    (first, second) =>
      productRank(first.name) - productRank(second.name) ||
      compareBuilds({
        first: second.buildNumber,
        second: first.buildNumber
      })
  )[0];
}

/**
 * The IDE a plugin is built against and run in: `--ide`, then the `INTELLIJ_SVELTE_IDE_HOME` and `WEBSTORM_HOME`
 * variables, then the best IDE installed in the usual places. Fails naming the flag and the variable.
 *
 * @example
 * const ide = resolveIdeHome({ flag: values.ide });
 * console.log(`Using ${ide.name} at ${ide.home}`);
 *
 * @param options - The `--ide` value and the places to look, which tests replace.
 */
export function resolveIdeHome({
  flag,
  env = process.env,
  roots
}: {
  flag?: string | undefined;
  env?: NodeJS.ProcessEnv;
  roots?: InstallRoots;
}) {
  const given = flag ?? env[IDE_HOME_VARIABLE] ?? env[FALLBACK_VARIABLE];
  if (given !== undefined) {
    const ide = readIde(path.resolve(given));
    if (ide === undefined) {
      throw new Error(
        `${given} is not an IDE folder (no ${PRODUCT_INFO} in it): pass the folder that holds bin/ and lib/ with --ide, or fix ${IDE_HOME_VARIABLE}`
      );
    }

    return ide;
  }

  const found = pickIde(findIdes(roots));
  if (found === undefined) {
    throw new Error(
      `No JetBrains IDE found in the usual places: install WebStorm or IntelliJ IDEA, or pass its folder with --ide <folder> or set ${IDE_HOME_VARIABLE}`
    );
  }

  return found;
}

/** `resolveIdeHome`, or nothing when no IDE can be found: for commands that can go without one. */
export function tryResolveIdeHome(flag?: string) {
  try {
    return resolveIdeHome({ flag });
  } catch {
    return undefined;
  }
}
