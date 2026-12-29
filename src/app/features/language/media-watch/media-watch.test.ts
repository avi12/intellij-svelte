import assert from "node:assert/strict";
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { fileStamp } from "#src/ide/media/file-reads.js";
import type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";

import type { WatchDirectoryOptions } from "./directories.ts";
import { createMediaWatch } from "./media-watch.ts";

const QUIET_MS = 15;
const ASKED_NODES = 1100;
const folder = mkdtempSync(join(tmpdir(), "media-watch-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

function write({ name, content }: { name: string; content: string }) {
  const file = join(folder, name);
  writeFileSync(file, content);
  return file;
}

/** The disk's events are played by the test; no real watcher is opened. */
function startWatch() {
  const told: ProviderKind[] = [];
  const targets: {
    kind: string;
    provider: string;
  }[] = [];
  const opened = new Map<string, (name: string | undefined) => void>();
  let closedEditors: ((editor: { path: string }) => void) | undefined;
  function fakeDirectory({ directory, onChange }: WatchDirectoryOptions) {
    opened.set(directory, onChange);
    return {
      close() {
        opened.delete(directory);
      }
    };
  }
  const watch = createMediaWatch({
    notify(target) {
      told.push(target.kind);
      targets.push(target);
    },
    onEditorClosed(listener) {
      closedEditors = listener;
      return () => {
        closedEditors = undefined;
      };
    },
    watchDirectory: fakeDirectory,
    quietMilliseconds: QUIET_MS
  });
  return {
    watch,
    told,
    targets,
    opened,
    closeEditor: (path: string) => closedEditors?.({ path }),
    isHearingEditors: () => closedEditors !== undefined,
    touch: ({ directory, name }: { directory: string; name: string }) => opened.get(directory)?.(name)
  };
}

function answerKey(scope: string) {
  return {
    kind: "inlays",
    provider: "pictures",
    scope
  } as const;
}

function record({
  watch,
  files,
  scope = "/doc/a.css"
}: {
  watch: ReturnType<typeof startWatch>["watch"];
  files: string[];
  scope?: string;
}) {
  watch.record({
    key: {
      kind: "inlays",
      provider: "pictures",
      scope
    },
    files: new Map(files.map(file => [file, fileStamp(file)])),
    answer: ["drawn"]
  });
}

test("a burst of writes to a file an answer read makes one re-ask of its kind", async () => {
  const { watch, told, touch } = startWatch();
  const file = write({
    name: "logo.png",
    content: "one"
  });
  record({
    watch,
    files: [file]
  });
  writeFileSync(file, "two, longer");
  for (let touches = 0; touches < 5; touches++) {
    touch({
      directory: folder,
      name: "logo.png"
    });
  }
  await delay(QUIET_MS * 6);
  assert.deepEqual(told, ["inlays"]);
  watch.close();
});

test("another file of the same directory asks for nothing, and the two share one watcher", async () => {
  const { watch, told, touch, opened } = startWatch();
  const file = write({
    name: "a.png",
    content: "one"
  });
  const second = write({
    name: "b.png",
    content: "one"
  });
  write({
    name: "other.png",
    content: "one"
  });
  record({
    watch,
    files: [file, second]
  });
  touch({
    directory: folder,
    name: "other.png"
  });
  await delay(QUIET_MS * 4);
  assert.deepEqual(told, []);
  assert.equal(opened.size, 1);
  watch.close();
});

test("a write that leaves the file as it was asks for nothing", async () => {
  const { watch, told, touch } = startWatch();
  const file = write({
    name: "same.png",
    content: "one"
  });
  record({
    watch,
    files: [file]
  });
  touch({
    directory: folder,
    name: "same.png"
  });
  await delay(QUIET_MS * 4);
  assert.deepEqual(told, []);
  watch.close();
});

test("a file that keeps changing is told once, after it stops", async () => {
  const { watch, told, touch } = startWatch();
  const file = write({
    name: "growing.png",
    content: "1"
  });
  record({
    watch,
    files: [file]
  });
  for (let size = 2; size < 6; size++) {
    writeFileSync(file, "x".repeat(size));
    touch({
      directory: folder,
      name: "growing.png"
    });
    await delay(QUIET_MS * 0.7);
  }
  assert.deepEqual(told, []);
  await delay(QUIET_MS * 6);
  assert.deepEqual(told, ["inlays"]);
  watch.close();
});

test("closing the editor drops its watch, and later changes ask for nothing", async () => {
  const { watch, told, touch, opened, closeEditor, isHearingEditors } = startWatch();
  const file = write({
    name: "closed.png",
    content: "one"
  });
  record({
    watch,
    files: [file],
    scope: "/doc/closed.css"
  });
  assert.equal(opened.size, 1);
  assert.ok(isHearingEditors());
  closeEditor("/doc/closed.css");
  assert.equal(opened.size, 0);
  assert.equal(isHearingEditors(), false);
  writeFileSync(file, "changed");
  touch({
    directory: folder,
    name: "closed.png"
  });
  await delay(QUIET_MS * 4);
  assert.deepEqual(told, []);
  assert.deepEqual(watch.size(), {
    answers: 0,
    files: 0,
    directories: 0
  });
});

test("an answer recorded anew replaces its files instead of adding to them", () => {
  const { watch } = startWatch();
  const first = write({
    name: "r1.png",
    content: "1"
  });
  const second = write({
    name: "r2.png",
    content: "1"
  });
  record({
    watch,
    files: [first]
  });
  record({
    watch,
    files: [second]
  });
  record({
    watch,
    files: [second]
  });
  assert.deepEqual(watch.size(), {
    answers: 1,
    files: 1,
    directories: 1
  });
  record({
    watch,
    files: []
  });
  assert.equal(watch.size().directories, 0);
  watch.close();
});

/** Waits for the notices, as a busy machine runs the watch's timers late; the assertion after it reports one that never came. */
async function toldTimes({ told, count }: { told: readonly string[]; count: number }) {
  for (let round = 0; round < 200 && told.length < count; round += 1) {
    await delay(QUIET_MS);
  }
}

test("a file deleted and made again is heard both times", async () => {
  const { watch, told, touch } = startWatch();
  const file = write({
    name: "cycle.png",
    content: "one"
  });
  record({
    watch,
    files: [file]
  });
  unlinkSync(file);
  touch({
    directory: folder,
    name: "cycle.png"
  });
  await toldTimes({
    told,
    count: 1
  });
  assert.deepEqual(told, ["inlays"]);
  // The provider asked again and recorded the missing file
  record({
    watch,
    files: [file]
  });
  writeFileSync(file, "back");
  touch({
    directory: folder,
    name: "cycle.png"
  });
  await toldTimes({
    told,
    count: 2
  });
  assert.deepEqual(told, ["inlays", "inlays"]);
  watch.close();
});

test("a file that reads badly keeps the last answer while it is there, and not once it is gone", () => {
  const { watch } = startWatch();
  const file = write({
    name: "half.png",
    content: "one"
  });
  const files = new Map([[file, fileStamp(file)]]);
  const key = answerKey("/doc/a.css");
  watch.record({
    key,
    files,
    answer: ["drawn"]
  });
  assert.deepEqual(
    watch.retain({
      key,
      files
    })?.value,
    ["drawn"]
  );
  // Still the answer after a second failure: the file is watched for the change that mends it
  assert.deepEqual(
    watch.retain({
      key,
      files
    })?.value,
    ["drawn"]
  );
  unlinkSync(file);
  assert.equal(
    watch.retain({
      key,
      files: new Map([[file, fileStamp(file)]])
    }),
    undefined
  );
  watch.close();
});

test("the host is told which provider to ask again, once, whatever the number of subjects that read the file", async () => {
  const { watch, targets, touch } = startWatch();
  const file = write({
    name: "node-icon.png",
    content: "one"
  });
  for (const subject of ["/p/a.ts", "/p/b.ts"]) {
    watch.record({
      key: {
        kind: "icons",
        provider: "status",
        subject
      },
      files: new Map([[file, fileStamp(file)]]),
      answer: {
        icon: null
      }
    });
  }
  watch.record({
    key: {
      kind: "icons",
      provider: "other",
      subject: "/p/a.ts"
    },
    files: new Map([[join(folder, "unread.png"), "missing"]]),
    answer: {
      icon: null
    }
  });
  assert.equal(watch.size().answers, 3);
  writeFileSync(file, "two, longer");
  touch({
    directory: folder,
    name: "node-icon.png"
  });
  await delay(QUIET_MS * 6);
  assert.deepEqual(targets, [
    {
      kind: "icons",
      provider: "status"
    }
  ]);
  watch.close();
});

test("answers asked once per item are bounded: the newest are kept", () => {
  const { watch } = startWatch();
  const file = write({
    name: "shared.png",
    content: "one"
  });
  const files = new Map([[file, fileStamp(file)]]);
  for (let node = 0; node < ASKED_NODES; node++) {
    watch.record({
      key: {
        kind: "tree",
        provider: "badges",
        subject: `/p/file-${node}.ts`
      },
      files,
      answer: null
    });
  }
  const { answers } = watch.size();
  assert.ok(answers <= 1024 && answers > 1000, `${answers} answers are watched`);
  watch.close();
});
