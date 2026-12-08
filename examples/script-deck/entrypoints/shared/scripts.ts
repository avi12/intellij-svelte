// package.json scripts as plain data: no IDE here, so all of it is tested
import { z } from "zod";

const manifestSchema = z.object({ scripts: z.record(z.string(), z.string()).default({}) });
/** A name safe to hand to a shell: what real script names are made of. */
const PLAIN_NAME = /^[\w:./-]+$/u;

export interface Script {
  name: string;
  command: string;
}

export const PackageManager = {
  NPM: "npm",
  BUN: "bun",
  PNPM: "pnpm",
  YARN: "yarn"
} as const;

export const PACKAGE_MANAGERS = Object.values(PackageManager);

/** The scripts of a package.json's text; empty when the text is not one. */
export function scriptsOf(text: string) {
  try {
    const { scripts } = manifestSchema.parse(JSON.parse(text));
    return Object.entries(scripts)
      .filter(([name]) => PLAIN_NAME.test(name))
      .map(([name, command]) => ({
        name,
        command
      }));
  } catch {
    return [];
  }
}

export function matching({ scripts, query }: { scripts: readonly Script[]; query: string }) {
  const wanted = query.trim().toLowerCase();
  return scripts.filter(({ name, command }) => `${name} ${command}`.toLowerCase().includes(wanted));
}

/** The last lines of a growing output, so a long run does not grow without end. */
export function tailOf({ text, lines }: { text: string; lines: number }) {
  return text.split("\n").slice(-lines).join("\n");
}
