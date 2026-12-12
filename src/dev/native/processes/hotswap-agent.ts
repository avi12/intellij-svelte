// The hot-swap agent the sandbox IDE of a development run is started with (`tooling/crates/hotswap-agent`)

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { platformFile } from "#src/native-addon/building/prebuilt.js";
import { cargoArtifactName } from "#src/native-addon/platform.js";

import { buildPackage, type CargoRun, runCargo, WORKSPACE } from "./binary.ts";

/** The agent's cargo package. */
const AGENT_PACKAGE = "hotswap-agent";
/** The environment variable that names an agent built elsewhere. */
const AGENT_VARIABLE = "INTELLIJ_SVELTE_HOTSWAP_AGENT";
/** How many hex digits of the library's hash name its copy. */
const VERSION_LENGTH = 16;

/** Where the agent comes from, which tests replace. */
export interface AgentSource {
  /** The exchange folder the copy is put in. */
  exchange: string;
  env?: NodeJS.ProcessEnv;
  workspace?: string;
  cargo?: CargoRun;
}

/** The agent's library: the one the variable names, else the release build, else the platform package's. */
function agentLibrary({ env, workspace }: { env: NodeJS.ProcessEnv; workspace: string }) {
  const named = env[AGENT_VARIABLE];
  if (named !== undefined) {
    return named;
  }

  const fileName = cargoArtifactName({
    addon: {
      name: AGENT_PACKAGE
    }
  });
  const built = path.join(workspace, "target", "release", fileName);
  if (existsSync(built)) {
    return built;
  }

  return (
    platformFile({
      workspace,
      fileName
    }) ?? built
  );
}

/**
 * The hot-swap agent for a development run, built with `cargo` when it is missing, as a copy in the exchange folder named
 * by its content (`agent-<hash>.dll`): a JVM that runs holds its library open, so a new agent never overwrites it.
 *
 * @returns The copy's absolute path, for `-agentpath`.
 * @throws {Error} When it is missing and cannot be built, saying what to install or run.
 * @example
 *   const agent = hotswapAgent({ exchange: ".intellij-svelte/host/.intellijPlatform/hotswap" });
 */
export function hotswapAgent({ exchange, env = process.env, workspace = WORKSPACE, cargo = runCargo }: AgentSource) {
  let library = agentLibrary({
    env,
    workspace
  });
  const isBuildNeeded = !existsSync(library) && env[AGENT_VARIABLE] === undefined;
  if (isBuildNeeded) {
    buildPackage({
      name: AGENT_PACKAGE,
      workspace,
      cargo,
      variable: AGENT_VARIABLE,
      what: "the hot-swap agent"
    });
    library = agentLibrary({
      env,
      workspace
    });
  }

  if (!existsSync(library)) {
    throw new Error(
      `no hot-swap agent at ${library}: run \`cargo build --release\` in ${workspace}, or set ${AGENT_VARIABLE}`
    );
  }

  const bytes = readFileSync(library);
  const version = createHash("sha256").update(bytes).digest("hex").slice(0, VERSION_LENGTH);
  const copy = path.resolve(exchange, `agent-${version}${path.extname(library)}`);
  if (!existsSync(copy)) {
    mkdirSync(exchange, { recursive: true });
    copyFileSync(library, copy);
  }

  return copy;
}
