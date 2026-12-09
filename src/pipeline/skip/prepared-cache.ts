import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import type { prepareProject } from "#src/pipeline/project.js";

/** What `prepareProject` returns, which is what a record holds so that a skipped prepare answers alike. */
export type PreparedProject = Awaited<ReturnType<typeof prepareProject>>;

const CACHE_FILE = "prepared.json";

const projectSchema = z.object({
  hostDirectory: z.string(),
  outDir: z.string(),
  sources: z.object({
    root: z.string(),
    configFile: z.string(),
    entrypointsDirectory: z.string(),
    alias: z.record(z.string(), z.string())
  }),
  watchFolders: z.array(z.string()),
  devOpenHint: z.string().optional(),
  properties: z.object({
    pluginName: z.string(),
    pluginVersion: z.string(),
    pluginSinceBuild: z.string()
  })
});

const recordSchema = z.object({
  /** The hash of the inputs the project was generated from; `null` when it cannot be vouched for. */
  key: z.string().nullable(),
  /** The folders outside the plugin's own sources that the project read, which the key covers. */
  watched: z.array(z.string()),
  /** What the dev report lists of the IDE's model, which only the IDE and the framework decide, so the key covers it. */
  nonDynamicPoints: z.array(z.string()),
  project: projectSchema
});

/** What a successful `prepare` left: the key of its inputs and what it returned. */
export type PreparedRecord = Omit<z.infer<typeof recordSchema>, "project"> & { project: PreparedProject };

/** The folder the generated host and this record live in unless the config names another, as the schema defaults it. */
function defaultOutDir() {
  return configSchema.shape.outDir.parse(undefined);
}

function recordFile(root: string) {
  return path.resolve(root, defaultOutDir(), CACHE_FILE);
}

/**
 * The record of the last successful prepare of a project.
 *
 * @param root - The plugin folder.
 * @returns The record, or `undefined` when there is none or it is not one this version wrote.
 * @example
 *   const record = readPrepared(process.cwd());
 */
export function readPrepared(root: string) {
  try {
    const parsed = recordSchema.safeParse(JSON.parse(readFileSync(recordFile(root), "utf8")));
    if (!parsed.success) {
      return undefined;
    }

    // JSON has no `undefined`: the key the project always has is put back
    const { project } = parsed.data;
    return {
      ...parsed.data,
      project: {
        ...project,
        devOpenHint: project.devOpenHint
      }
    };
  } catch {
    return undefined;
  }
}

/**
 * Forgets the record: a prepare that starts changes the host project, so what it fails to finish must never be
 * taken for the earlier state.
 *
 * @param root - The plugin folder.
 * @example
 *   forgetPrepared(process.cwd());
 */
export function forgetPrepared(root: string) {
  rmSync(recordFile(root), { force: true });
}

/**
 * Records a prepare that went through.
 *
 * @param options - The plugin folder and the record.
 * @example
 *   writePrepared({ root, record: { key, watched, project } });
 */
export function writePrepared({ root, record }: { root: string; record: PreparedRecord }) {
  const file = recordFile(root);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(record));
}
