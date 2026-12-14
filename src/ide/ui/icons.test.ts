import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { IconsMessageType } from "#src/protocol/areas/ui/icons.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { readIcon, readImage } from "./icons.ts";

const PNG = "iVBORw0KGgo=";

function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const asked: unknown[] = [];
  host.onMessage(IconsMessageType.READ_ICON, ({ data }) => {
    asked.push(data);
    return data.name === "AllIcons.Actions.Copy" ? { png: PNG } : null;
  });
  host.onMessage(IconsMessageType.READ_IMAGE, ({ data }) => {
    asked.push(data);
    return {
      image: {
        png: PNG
      },
      width: data.width ?? 16,
      height: data.height ?? 16
    };
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return {
    asked,
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

test("readIcon asks the host for a named icon at a size, 16 when none is given, and gets a PNG", async () => {
  const { asked, stop } = startFakeHost();
  assert.deepEqual(
    await readIcon({
      name: "AllIcons.Actions.Copy",
      size: 24
    }),
    { png: PNG }
  );
  assert.deepEqual(await readIcon({ name: "AllIcons.Actions.Copy" }), { png: PNG });
  assert.deepEqual(asked, [
    {
      name: "AllIcons.Actions.Copy",
      size: 24
    },
    {
      name: "AllIcons.Actions.Copy",
      size: 16
    }
  ]);
  stop();
});

test("readIcon answers null for what the host does not know, and takes a file by path", async () => {
  const { asked, stop } = startFakeHost();
  assert.equal(await readIcon({ path: "/plugin/assets/run.svg" }), null);
  assert.deepEqual(asked, [
    {
      path: "/plugin/assets/run.svg",
      size: 16
    }
  ]);
  stop();
});

test("readImage fits a picture into a box, sends its bytes as the raster the host decodes and answers its size", async () => {
  const { asked, stop } = startFakeHost();
  const picture = await readImage({
    source: {
      data: PNG
    },
    height: 20,
    width: 40
  });
  assert.deepEqual(picture, {
    image: {
      png: PNG
    },
    width: 40,
    height: 20
  });
  assert.deepEqual(asked, [
    {
      source: {
        png: PNG
      },
      width: 40,
      height: 20
    }
  ]);
  stop();
});

test("readImage takes a data URI and a background colour, and the host gets the raster bytes", async () => {
  const { asked, stop } = startFakeHost();
  await readImage({
    source: {
      dataUri: `data:image/bmp;base64,${PNG}`
    },
    background: "#1e1f22"
  });
  assert.deepEqual(asked, [
    {
      source: {
        png: PNG
      },
      width: 16,
      height: 16,
      background: "#1e1f22"
    }
  ]);
  stop();
});
