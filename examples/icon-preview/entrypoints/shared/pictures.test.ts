import assert from "node:assert/strict";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import type { ImageBox } from "intellij-svelte/ide";

import { LocationKind } from "./locations.ts";
import { createPictureLoader } from "./pictures.ts";
import { createValidatedCache } from "./validated-cache.ts";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>';
const BOX = {
  width: 48,
  height: 16
};

function slash(file: string) {
  return file.replaceAll("\\", "/");
}

function fakeHost() {
  const drawn: unknown[] = [];
  return {
    drawn,
    async readImage({ source, ...box }: ImageBox & { source: { svg: string } | { data: string } }) {
      drawn.push(source);
      return {
        image: {
          png: "AAAA"
        },
        width: box.width ?? 16,
        height: box.height ?? 16
      };
    }
  };
}

function response({
  body = SVG,
  status = 200,
  headers = {}
}: {
  body?: string;
  status?: number;
  headers?: Record<string, string>;
}) {
  return new Response(status === 304 ? null : body, {
    status,
    headers
  });
}

test("a validated cache asks its source once while fresh, then with the validator, and shares a load in flight", async () => {
  let time = 0;
  const cache = createValidatedCache<string>({
    freshMs: 100,
    failedMs: 50,
    now: () => time
  });
  const asked: (string | null)[] = [];
  async function fetch(previous: { validator: string } | null) {
    asked.push(previous?.validator ?? null);
    return previous
      ? { isUnchanged: true as const }
      : {
          value: "v1",
          validator: "tag"
        };
  }
  const [first, second] = await Promise.all([cache.get("k", fetch), cache.get("k", fetch)]);
  assert.deepEqual([first, second, asked], ["v1", "v1", [null]]);
  time = 99;
  await cache.get("k", fetch);
  assert.deepEqual(asked, [null]);
  time = 150;
  assert.equal(await cache.get("k", fetch), "v1");
  assert.deepEqual(asked, [null, "tag"]);
});

test("a failure is remembered for a while and then tried again", async () => {
  let time = 0;
  const cache = createValidatedCache<string>({
    freshMs: 100,
    failedMs: 50,
    now: () => time
  });
  let calls = 0;
  function fetch() {
    calls += 1;
    return Promise.reject(new Error("down"));
  }
  assert.equal(await cache.get("k", fetch), null);
  time = 40;
  assert.equal(await cache.get("k", fetch), null);
  assert.equal(calls, 1);
  time = 60;
  await cache.get("k", fetch);
  assert.equal(calls, 2);
  assert.equal(cache.peek("missing"), undefined);
});

test("a remote image is fetched once, drawn once, and asked again with its ETag after it goes stale", async () => {
  let time = 0;
  const host = fakeHost();
  const seen: (string | null)[] = [];
  const loader = createPictureLoader({
    readImage: host.readImage,
    now: () => time,
    async fetchImpl(_url, init) {
      const headers = new Headers(init?.headers);
      seen.push(headers.get("if-none-match"));
      return headers.has("if-none-match")
        ? response({ status: 304 })
        : response({
            headers: {
              etag: '"v1"'
            }
          });
    }
  });
  const request = {
    location: {
      kind: LocationKind.REMOTE,
      url: "https://example.com/a.svg"
    },
    box: BOX,
    isLoadingRemote: true,
    confineTo: null
  } as const;
  const first = await loader.load(request);
  const second = await loader.load(request);
  assert.equal(first?.origin, "https://example.com/a.svg");
  assert.equal(second, first);
  time = 400_000;
  assert.equal(await loader.load(request), first);
  assert.deepEqual(seen, [null, '"v1"']);
  assert.equal(host.drawn.length, 1);
});

test("with remote loading turned off nothing is fetched", async () => {
  let fetched = 0;
  const loader = createPictureLoader({
    readImage: fakeHost().readImage,
    async fetchImpl() {
      fetched += 1;
      return response({});
    }
  });
  const picture = await loader.load({
    location: {
      kind: LocationKind.REMOTE,
      url: "https://example.com/a.svg"
    },
    box: BOX,
    isLoadingRemote: false,
    confineTo: null
  });
  assert.equal(picture, null);
  assert.equal(fetched, 0);
});

test("a redirect to anything but http or https, a failing status and an oversized body all end as no picture", async () => {
  const answers = [
    () =>
      response({
        status: 302,
        headers: {
          location: "file:///C:/secret.svg"
        }
      }),
    () =>
      response({
        status: 302,
        headers: {
          location: "ftp://example.com/a.svg"
        }
      }),
    () => response({ status: 500 }),
    () =>
      response({
        body: "x".repeat(1_000_001),
        headers: {
          "content-length": "1000001"
        }
      })
  ];
  for (const answer of answers) {
    const loader = createPictureLoader({
      readImage: fakeHost().readImage,
      fetchImpl: async () => answer()
    });
    const picture = await loader.load({
      location: {
        kind: LocationKind.REMOTE,
        url: "https://example.com/a.svg"
      },
      box: BOX,
      isLoadingRemote: true,
      confineTo: null
    });
    assert.equal(picture, null);
  }
});

test("a redirect between https locations is followed, at most a few times", async () => {
  let hops = 0;
  const loader = createPictureLoader({
    readImage: fakeHost().readImage,
    async fetchImpl(url) {
      hops += 1;
      return String(url).endsWith("/start.svg")
        ? response({
            status: 301,
            headers: {
              location: "/final.svg"
            }
          })
        : response({});
    }
  });
  const picture = await loader.load({
    location: {
      kind: LocationKind.REMOTE,
      url: "https://example.com/start.svg"
    },
    box: BOX,
    isLoadingRemote: true,
    confineTo: null
  });
  assert.equal(picture?.origin, "https://example.com/start.svg");
  assert.equal(hops, 2);
});

test("a local image is read from beside the file, redrawn when its modification time changes, and kept inside the project", async () => {
  const project = slash(await mkdtemp(path.join(tmpdir(), "icon-preview-")));
  try {
    await writeFile(`${project}/a.svg`, SVG);
    const host = fakeHost();
    let time = 0;
    const loader = createPictureLoader({
      readImage: host.readImage,
      now: () => time
    });
    const request = {
      location: {
        kind: LocationKind.FILE,
        candidates: [`${project}/a.svg`]
      },
      box: BOX,
      isLoadingRemote: true,
      confineTo: project
    } as const;
    const first = await loader.load(request);
    assert.ok(first);
    assert.equal(await loader.load(request), first);
    assert.equal(host.drawn.length, 1);
    await writeFile(`${project}/a.svg`, SVG.replace("M0", "M1"));
    await utimes(`${project}/a.svg`, new Date(), new Date(Date.now() + 5000));
    time = 10_000;
    const changed = await loader.load(request);
    assert.notEqual(changed, first);
    assert.equal(host.drawn.length, 2);
    const outside = await loader.load({
      ...request,
      confineTo: `${project}/elsewhere`
    });
    assert.equal(outside, null);
    const missing = await loader.load({
      ...request,
      location: {
        kind: LocationKind.FILE,
        candidates: [`${project}/none.svg`]
      }
    });
    assert.equal(missing, null);
  } finally {
    await rm(project, {
      recursive: true,
      force: true
    });
  }
});
