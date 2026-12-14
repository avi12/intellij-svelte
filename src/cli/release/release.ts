// `sign` and `publish`. The config, the variables and the key files are read on every run, so an edit of any applies
// to the next one.

import { existsSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { type Arguments, Command } from "#src/cli/arguments.js";
import { HOST_FOLDER, loadConfig, pluginVersion } from "#src/pipeline/project-config.js";

import { channelSchema, publishSchema } from "./channel.ts";
import { readSigning, requireSigning, requireToken, type Signing } from "./credentials.ts";
import { signZip } from "./signer.ts";
import { hostSchema, MARKETPLACE_HOST, uploadPlugin } from "./upload.ts";

const ZIP_EXTENSION = ".zip";
const SIGNED_SUFFIX = "-signed";

const flagsSchema = z.object({
  channel: channelSchema.optional(),
  host: hostSchema.default(MARKETPLACE_HOST)
});

type Values = Arguments["values"];

/** The zip `--zip` names, else the one `build` wrote for the config's id and version. */
async function findZip(values: Values) {
  const config = await loadConfig(values.root);
  const { id } = config.manifest;
  const version = pluginVersion({
    root: values.root,
    config
  });
  const distributions = path.resolve(values.root, config.outDir, HOST_FOLDER, "build", "distributions");
  const zip = path.resolve(values.zip ?? path.join(distributions, `${id}-${version}${ZIP_EXTENSION}`));
  if (!existsSync(zip)) {
    throw new Error(`There is no plugin zip at ${zip}. Run \`intellij-svelte build\` first, or pass --zip <file>.`);
  }

  return {
    config,
    zip
  };
}

async function sign({ zip, signing, values }: { zip: string; signing: Signing; values: Values }) {
  const { dir, name } = path.parse(zip);
  const output = path.join(dir, `${name}${SIGNED_SUFFIX}${ZIP_EXTENSION}`);
  if (values["dry-run"]) {
    console.log(`Dry run: would sign ${zip} into ${output}`);
    return output;
  }

  await signZip({
    input: zip,
    output,
    signing,
    jar: values.signer,
    ide: values.ide
  });
  console.log(`Signed ${output}`);
  return output;
}

/**
 * Runs `sign` or `publish`.
 *
 * @param options - The command and its flags.
 * @returns A promise that rejects with what is missing or refused, and the fix.
 * @example
 *   await runRelease({ command: "publish", values });
 */
export async function runRelease({
  command,
  values
}: {
  command: typeof Command.SIGN | typeof Command.SUBMIT | typeof Command.PUBLISH;
  values: Values;
}) {
  const flags = flagsSchema.safeParse(values);
  if (!flags.success) {
    throw new Error(z.prettifyError(flags.error));
  }

  const { config, zip } = await findZip(values);
  if (command === Command.SIGN) {
    await sign({
      zip,
      signing: requireSigning(process.env),
      values
    });
    return;
  }

  const token = requireToken(process.env);
  // A zip named with --zip is uploaded as it is: it may be signed already.
  const signing = values.zip === undefined ? readSigning(process.env) : undefined;
  const file =
    signing === undefined
      ? zip
      : await sign({
          zip,
          signing,
          values
        });
  const { id } = config.manifest;
  const defaults = config.publish ?? publishSchema.parse({});
  const channel = flags.data.channel ?? defaults.channel;
  const isHidden = values.hidden ?? defaults.hidden;
  const { host } = flags.data;
  const what = `${file} as ${id} to ${host}, channel ${channel}${isHidden ? ", hidden" : ""}`;
  if (values["dry-run"]) {
    console.log(`Dry run: would upload ${what}`);
    return;
  }

  await uploadPlugin({
    host,
    token,
    file,
    xmlId: id,
    channel,
    isHidden
  });
  console.log(`Uploaded ${what}. The Marketplace reviews it before it shows.`);
}
