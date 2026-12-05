// The Marketplace's upload call: https://plugins.jetbrains.com/docs/marketplace/plugin-upload.html

import { openAsBlob, statSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { ReleaseChannel } from "./channel.ts";
import { ReleaseVariable } from "./credentials.ts";

export const MARKETPLACE_HOST = "https://plugins.jetbrains.com";
const UPLOAD_PATH = "/api/updates/upload";
const MAXIMUM_BYTES = 400 * 1024 * 1024;
const LOCAL_HOSTS: readonly string[] = ["localhost", "127.0.0.1", "[::1]"];

const HttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500
} as const;

/** The Marketplace's address: https, as the token goes to it, except on this machine. */
export const hostSchema = z
  .url()
  .refine(
    url => new URL(url).protocol === "https:" || LOCAL_HOSTS.includes(new URL(url).hostname),
    "--host must be an https address, as the token is sent to it"
  );

function fix(status: number) {
  const isRefusedToken = status === HttpStatus.UNAUTHORIZED || status === HttpStatus.FORBIDDEN;
  if (isRefusedToken) {
    return `Check ${ReleaseVariable.PUBLISH_TOKEN}, and that its account may upload this plugin.`;
  }

  if (status === HttpStatus.NOT_FOUND) {
    return "The first version of a plugin is uploaded by hand at https://plugins.jetbrains.com/plugin/add; also check manifest.id.";
  }

  if (status >= HttpStatus.SERVER_ERROR) {
    return "The upload may still have arrived: look at the plugin's versions before trying again.";
  }

  return "A version can be uploaded once: raise manifest.version (or package.json's), build, and publish again.";
}

/**
 * Uploads an update of a plugin that is already on the Marketplace.
 *
 * @param options - Where to, the token, the zip, the plugin's id, the channel and whether the update stays hidden.
 * @returns A promise that rejects with the Marketplace's answer and the fix.
 * @example
 *   await uploadPlugin({ host, token, file: "todo.zip", xmlId: "com.example.todo", channel: "beta", isHidden: false });
 */
export async function uploadPlugin({
  host,
  token,
  file,
  xmlId,
  channel,
  isHidden
}: {
  host: string;
  token: string;
  file: string;
  xmlId: string;
  channel: ReleaseChannel;
  isHidden: boolean;
}) {
  if (statSync(file).size > MAXIMUM_BYTES) {
    throw new Error(`${file} is over the Marketplace's 400 MB limit. Make the plugin smaller.`);
  }

  const form = new FormData();
  form.set("xmlId", xmlId);
  form.set("file", await openAsBlob(file), path.basename(file));

  // The Marketplace reads a missing channel as the default, stable one.
  if (channel !== ReleaseChannel.STABLE) {
    form.set("channel", channel);
  }

  if (isHidden) {
    form.set("isHidden", "true");
  }

  const response = await fetch(new URL(UPLOAD_PATH, host), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: form,
    // A redirect must not carry the token elsewhere.
    redirect: "error"
  });
  if (!response.ok) {
    const answer = await response.text();
    throw new Error(
      `The Marketplace refused the upload (${response.status}): ${answer.trim()}\n${fix(response.status)}`
    );
  }
}
