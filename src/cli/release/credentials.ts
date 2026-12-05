// The secrets, read from environment variables under the names the IntelliJ Platform's signing guide uses.

import { existsSync, readFileSync } from "node:fs";

import { z } from "zod";

/** The environment variables `sign` and `publish` read. */
export const ReleaseVariable = {
  PUBLISH_TOKEN: "PUBLISH_TOKEN",
  CERTIFICATE_CHAIN: "CERTIFICATE_CHAIN",
  CERTIFICATE_CHAIN_FILE: "CERTIFICATE_CHAIN_FILE",
  PRIVATE_KEY: "PRIVATE_KEY",
  PRIVATE_KEY_FILE: "PRIVATE_KEY_FILE",
  PRIVATE_KEY_PASSWORD: "PRIVATE_KEY_PASSWORD"
} as const;
type ReleaseVariable = (typeof ReleaseVariable)[keyof typeof ReleaseVariable];

const PEM_START = "-----BEGIN";
const SIGNING_HELP = "https://plugins.jetbrains.com/docs/intellij/plugin-signing.html shows how to make them";
// A variable that is set but empty, as CI leaves a missing secret, counts as unset.
const valueSchema = z
  .string()
  .optional()
  .transform(value => (value?.trim() ? value : undefined));
const environmentSchema = z.object({
  [ReleaseVariable.PUBLISH_TOKEN]: valueSchema,
  [ReleaseVariable.CERTIFICATE_CHAIN]: valueSchema,
  [ReleaseVariable.CERTIFICATE_CHAIN_FILE]: valueSchema,
  [ReleaseVariable.PRIVATE_KEY]: valueSchema,
  [ReleaseVariable.PRIVATE_KEY_FILE]: valueSchema,
  [ReleaseVariable.PRIVATE_KEY_PASSWORD]: valueSchema
});
type Environment = z.infer<typeof environmentSchema>;

/** A PEM given as a variable: its text, or the path of a file that holds it. */
export type Pem = { text: string } | { file: string };

/** A PEM from the variable that holds it (as text, or base64 of the text), or from the one naming its file. */
function readPem({
  environment,
  textName,
  fileName
}: {
  environment: Environment;
  textName: ReleaseVariable;
  fileName: ReleaseVariable;
}) {
  const value = environment[textName];
  if (value !== undefined) {
    const text = value.trim().startsWith(PEM_START) ? value : Buffer.from(value, "base64").toString("utf8");
    if (!text.trim().startsWith(PEM_START)) {
      throw new Error(
        `${textName} is neither a PEM text nor its base64. Set it to the file's content, or ${fileName} to its path.`
      );
    }

    return { text } satisfies Pem;
  }

  const file = environment[fileName];
  if (file === undefined) {
    return undefined;
  }

  const isPem = existsSync(file) && readFileSync(file, "utf8").includes(PEM_START);
  if (!isPem) {
    throw new Error(`${fileName} names ${file}, which is not a PEM file. Point it at a file with "${PEM_START}".`);
  }

  return { file } satisfies Pem;
}

/**
 * The key and certificate to sign with.
 *
 * @param variables - The environment.
 * @returns Them, or `undefined` when no signing variable is set at all.
 * @example
 *   const signing = readSigning(process.env);
 */
export function readSigning(variables: NodeJS.ProcessEnv) {
  const environment = environmentSchema.parse(variables);
  const certificateChain = readPem({
    environment,
    textName: ReleaseVariable.CERTIFICATE_CHAIN,
    fileName: ReleaseVariable.CERTIFICATE_CHAIN_FILE
  });
  const privateKey = readPem({
    environment,
    textName: ReleaseVariable.PRIVATE_KEY,
    fileName: ReleaseVariable.PRIVATE_KEY_FILE
  });
  const password = environment[ReleaseVariable.PRIVATE_KEY_PASSWORD];
  const isUnset = certificateChain === undefined && privateKey === undefined && password === undefined;
  if (isUnset) {
    return undefined;
  }

  if (certificateChain === undefined || privateKey === undefined) {
    const name = certificateChain === undefined ? ReleaseVariable.CERTIFICATE_CHAIN : ReleaseVariable.PRIVATE_KEY;
    throw new Error(`Signing needs ${name}: set it, or ${name}_FILE to the file's path. ${SIGNING_HELP}.`);
  }

  return {
    certificateChain,
    privateKey,
    password
  };
}

/** What `sign` signs with. */
export type Signing = NonNullable<ReturnType<typeof readSigning>>;

/**
 * What `sign` cannot do without, unlike `publish`.
 *
 * @param variables - The environment.
 * @returns The key and certificate.
 * @example
 *   const signing = requireSigning(process.env);
 */
export function requireSigning(variables: NodeJS.ProcessEnv) {
  const signing = readSigning(variables);
  if (signing === undefined) {
    throw new Error(
      `Signing needs CERTIFICATE_CHAIN and PRIVATE_KEY (or each with _FILE, a path), and PRIVATE_KEY_PASSWORD for an encrypted key. ${SIGNING_HELP}.`
    );
  }

  return signing;
}

/**
 * The Marketplace token.
 *
 * @param variables - The environment.
 * @returns It.
 * @example
 *   const token = requireToken(process.env);
 */
export function requireToken(variables: NodeJS.ProcessEnv) {
  const token = environmentSchema.parse(variables)[ReleaseVariable.PUBLISH_TOKEN];
  if (token === undefined) {
    throw new Error(
      `${ReleaseVariable.PUBLISH_TOKEN} is not set. Create a token under "My Tokens" in your JetBrains Marketplace profile and set it in the environment.`
    );
  }

  return token.trim();
}
