import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { TransferFailure } from "#src/protocol/areas/web/data/downloads.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { downloads } from "./downloads.ts";
import { DownloadState, InterruptReason } from "./enums.ts";
import { resolveFilename, suggestFilename } from "./naming.ts";
import { queryDownloads } from "./search.ts";
import type { DownloadDelta } from "./types.ts";

const REPORT_URL = "https://example.com/files/report%20one.txt?token=1";
let home = "";

before(async () => {
  home = await mkdtemp(path.join(tmpdir(), "downloads-"));
  process.env["HOME"] = home;
  process.env["USERPROFILE"] = home;
});
after(() =>
  rm(home, {
    recursive: true,
    force: true
  })
);

async function stateOf(id: number) {
  const [item] = await downloads.search({ id });
  assert.ok(item);
  return item;
}

/** Waits for the file work a download does after the host's last word. */
async function until(isDone: () => Promise<boolean> | boolean) {
  for (let iTry = 0; iTry < 200 && !(await isDone()); iTry++) {
    await delay(5);
  }
}

function untilComplete(id: number) {
  return until(async () => {
    const { state } = await stateOf(id);
    return state === DownloadState.COMPLETE;
  });
}

test("a download is named by the server, replaces no file, and reports changes", async () => {
  const ide = await createFakeIde();
  const deltas: DownloadDelta[] = [];
  downloads.onChanged.addListener(delta => deltas.push(delta));
  const names: string[] = [];
  for (const content of ["first", "second"]) {
    const id = await downloads.download({ url: REPORT_URL });
    await ide.downloads.respond({
      content,
      contentDisposition: 'attachment; filename="a.txt"'
    });
    await untilComplete(id);
    const item = await stateOf(id);
    assert.equal(await readFile(item.filename, "utf8"), content);
    names.push(path.basename(item.filename));
  }

  assert.deepEqual(names, ["a.txt", "a (1).txt"]);
  assert.ok(deltas.some(({ state }) => state?.current === DownloadState.COMPLETE));
  assert.ok(deltas.every(delta => !("bytesReceived" in delta)));
  await ide.stop();
});

test("pause keeps the bytes and resume asks for the rest", async () => {
  const ide = await createFakeIde();
  const id = await downloads.download({
    url: REPORT_URL,
    filename: "kept/b.txt"
  });
  await ide.downloads.respond({
    content: "half ",
    totalBytes: 10,
    isPartial: true
  });
  await downloads.pause(id);
  await downloads.resume(id);
  const transfer = ide.downloads.transfers.at(-1);
  assert.equal(transfer?.offset, 5);
  assert.deepEqual(transfer.headers, [
    {
      name: "If-Range",
      value: '"fake"'
    }
  ]);
  await ide.downloads.respond({
    content: "whole",
    totalBytes: 10
  });
  await untilComplete(id);
  const { filename } = await stateOf(id);
  assert.equal(await readFile(filename, "utf8"), "half whole");
  await downloads.open(id);
  await downloads.show(id);
  assert.deepEqual([...ide.downloads.opened, ...ide.downloads.shown], [filename, filename]);
  await downloads.removeFile(id);
  const removed = await stateOf(id);
  assert.equal(removed.exists, false);
  await ide.stop();
});

test("cancel deletes what arrived and erase forgets the download", async () => {
  const ide = await createFakeIde();
  const id = await downloads.download({
    url: REPORT_URL,
    filename: "c.txt"
  });
  await ide.downloads.respond({
    content: "part",
    totalBytes: 10,
    isPartial: true
  });
  const partial = ide.downloads.transfers.at(-1)?.path ?? "";
  await downloads.cancel(id);
  await until(() => !existsSync(partial));
  assert.equal(existsSync(partial), false);
  const canceled = await stateOf(id);
  assert.equal(canceled.error, InterruptReason.USER_CANCELED);
  const gone: number[] = [];
  downloads.onErased.addListener(erasedId => gone.push(erasedId));
  const ids = await downloads.erase({ id });
  assert.deepEqual([ids, gone], [[id], [id]]);
  await ide.stop();
});

test("failures, a cancelled save dialog and bad options say what happened", async () => {
  const ide = await createFakeIde();
  const id = await downloads.download({ url: REPORT_URL });
  await ide.downloads.fail({
    failure: TransferFailure.HTTP,
    status: 404
  });
  const failed = await stateOf(id);
  assert.equal(failed.error, InterruptReason.SERVER_BAD_CONTENT);
  await assert.rejects(
    downloads.download({
      url: REPORT_URL,
      saveAs: true
    }),
    /canceled/u
  );
  await assert.rejects(downloads.download({ url: "file:///etc/passwd" }), /http/u);
  await assert.rejects(
    downloads.download({
      url: REPORT_URL,
      filename: "../x"
    }),
    /Downloads folder/u
  );
  await assert.rejects(downloads.pause(999), /Invalid download id/u);
  await ide.stop();
});

test("file names are safe", () => {
  const names = [null, "attachment; filename*=UTF-8''%C3%A9.txt", 'filename="../../x"'].map(contentDisposition =>
    suggestFilename({
      url: REPORT_URL,
      contentDisposition
    })
  );
  assert.deepEqual(names, ["report one.txt", "é.txt", "_.._x"]);
  assert.equal(
    suggestFilename({
      url: "https://example.com/",
      contentDisposition: null
    }),
    "download"
  );
  assert.throws(() => resolveFilename("/abs"));
});

test("a query filters, orders and limits", () => {
  const items = [1, 2, 3].map(id => ({
    id,
    url: `https://example.com/${id}`,
    finalUrl: `https://example.com/${id}`,
    filename: `/d/${id}`,
    mime: "",
    startTime: new Date(id).toISOString(),
    state: DownloadState.COMPLETE,
    paused: false,
    canResume: false,
    bytesReceived: id,
    totalBytes: id,
    fileSize: id,
    exists: true
  }));
  const found = queryDownloads({
    items,
    query: {
      query: ["-/d/2"],
      orderBy: ["-startTime"],
      limit: 1
    }
  });
  assert.deepEqual(
    found.map(item => item.id),
    [3]
  );
});
