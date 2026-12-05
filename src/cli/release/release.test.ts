import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { ReleaseVariable } from "./credentials.ts";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("../main.ts", import.meta.url));
const REGISTER = new URL("../../../scripts/test/register.ts", import.meta.url).href;
const TOKEN = "perm:fake-token";
const withToken = { [ReleaseVariable.PUBLISH_TOKEN]: TOKEN };

interface Received {
  url: string | undefined;
  authorization: string | undefined;
  form: FormData;
}

// A stand-in for the Marketplace: it keeps what it was sent, and answers with `status`.
const received: Received[] = [];
let status = 200;
let host = "";
const server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk));
  }

  const type = request.headers["content-type"] ?? "";
  received.push({
    url: request.url,
    authorization: request.headers.authorization,
    form: await new Response(Buffer.concat(chunks), {
      headers: {
        "content-type": type
      }
    }).formData()
  });
  response.writeHead(status).end(status === 200 ? "{}" : "plugin already contains version 1.0.0");
});

before(async () => {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(typeof address === "object" && address !== null);
  host = `http://127.0.0.1:${address.port}`;
});
after(() => server.close());

function writeConfig({ root, publish }: { root: string; publish: string }) {
  writeFileSync(
    path.join(root, "intellij-svelte.config.ts"),
    `export const config = {
  manifest: { id: "com.example.todo", name: "Todo", vendor: { name: "Me" }, description: "Todo", version: "1.0.0" },
  publish: ${publish}
};`
  );
}

function plugin(publish = "{}") {
  const root = mkdtempSync(path.join(tmpdir(), "intellij-svelte-release-"));
  const folder = path.join(root, ".intellij-svelte", "host", "build", "distributions");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "com.example.todo-1.0.0.zip"), "zip bytes");
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ type: "module" }));
  writeConfig({
    root,
    publish
  });
  return root;
}

function cli({ root, flags, variables = {} }: { root: string; flags: string[]; variables?: Record<string, string> }) {
  const cleared = Object.fromEntries(Object.values(ReleaseVariable).map(name => [name, ""]));
  return run(process.execPath, ["--import", REGISTER, CLI, ...flags, "--root", root, "--host", host], {
    env: {
      ...process.env,
      ...cleared,
      ...variables
    }
  });
}

test("publish uploads the built zip with the token, and an edit of the config applies to the next run", async () => {
  const root = plugin();
  const publish = {
    root,
    flags: ["publish"],
    variables: withToken
  };
  await cli(publish);
  const first = received.at(-1);
  assert.ok(first);
  assert.equal(first.url, "/api/updates/upload");
  assert.equal(first.authorization, `Bearer ${TOKEN}`);
  assert.equal(first.form.get("xmlId"), "com.example.todo");
  assert.equal(first.form.get("channel"), null);
  assert.equal(first.form.get("isHidden"), null);
  const file = first.form.get("file");
  assert.ok(file instanceof File);
  assert.equal(file.name, "com.example.todo-1.0.0.zip");
  assert.equal(await file.text(), "zip bytes");

  writeConfig({
    root,
    publish: `{ channel: "beta", hidden: true }`
  });
  await cli(publish);
  assert.equal(received.at(-1)?.form.get("channel"), "beta");
  assert.equal(received.at(-1)?.form.get("isHidden"), "true");

  await cli({
    ...publish,
    flags: ["publish", "--channel", "eap"]
  });
  assert.equal(received.at(-1)?.form.get("channel"), "eap");
});

test("a dry run sends nothing and does not print the secrets", async () => {
  const count = received.length;
  const { stdout } = await cli({
    root: plugin(),
    flags: ["publish", "--dry-run"],
    variables: {
      ...withToken,
      [ReleaseVariable.CERTIFICATE_CHAIN]: "-----BEGIN CERTIFICATE-----",
      [ReleaseVariable.PRIVATE_KEY]: Buffer.from("-----BEGIN PRIVATE KEY-----").toString("base64")
    }
  });
  assert.match(stdout, /would sign .*com\.example\.todo-1\.0\.0\.zip into .*-signed\.zip/u);
  assert.match(stdout, /would upload .*-signed\.zip as com\.example\.todo/u);
  assert.doesNotMatch(stdout, /fake-token|BEGIN/u);
  assert.equal(received.length, count);
});

test("what is missing or wrong is named with its fix", async () => {
  const root = plugin();
  const cases = [
    {
      flags: ["publish"],
      message: /PUBLISH_TOKEN is not set/u
    },
    {
      flags: ["sign"],
      message: /CERTIFICATE_CHAIN and PRIVATE_KEY/u
    },
    {
      flags: ["sign"],
      variables: {
        [ReleaseVariable.CERTIFICATE_CHAIN]: "-----BEGIN CERTIFICATE-----"
      },
      message: /Signing needs PRIVATE_KEY/u
    },
    {
      flags: ["publish", "--channel", "gamma"],
      variables: withToken,
      message: /channel/u
    },
    {
      flags: ["publish", "--zip", path.join(root, "none.zip")],
      variables: withToken,
      message: /intellij-svelte build/u
    }
  ];
  for (const { message, ...options } of cases) {
    await assert.rejects(
      cli({
        root,
        ...options
      }),
      message
    );
  }

  await assert.rejects(
    cli({
      root: plugin(`{ chanel: "beta" }`),
      flags: ["publish"],
      variables: withToken
    }),
    /chanel/u
  );
  status = 400;
  await assert.rejects(
    cli({
      root,
      flags: ["publish"],
      variables: withToken
    }),
    /400\): plugin already contains version 1\.0\.0[\s\S]*raise manifest\.version/u
  );
  status = 200;
});
