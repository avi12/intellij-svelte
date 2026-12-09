import assert from "node:assert/strict";
import { test } from "node:test";

import { GENERATED_NOTICE, renderMessageType, renderStyleKey, renderWebMessages } from "./render.ts";

const AREAS = [
  {
    constant: "HelloMessageType",
    file: "platform/session",
    entries: {
      HELLO: "hello",
      SHUTDOWN: "shutdown"
    }
  },
  {
    constant: "BadgeMessageType",
    file: "web/badge",
    entries: {
      SET_APP_BADGE: "setAppBadge"
    }
  }
];

test("the message type holds the version and only the areas outside the web folder", () => {
  const text = renderMessageType({
    areas: AREAS,
    version: 7
  });
  assert.ok(text.startsWith(GENERATED_NOTICE));
  assert.match(
    text,
    /const val PROTOCOL_VERSION = 7\n\n {2}const val HELLO = "hello"\n {2}const val SHUTDOWN = "shutdown"\n\}/u
  );
  assert.doesNotMatch(text, /SET_APP_BADGE/u);
});

test("a web area becomes an object named after its constant", () => {
  assert.match(
    renderWebMessages({ areas: AREAS }),
    /internal object BadgeMessage \{\n {2}const val SET_APP_BADGE = "setAppBadge"\n\}/u
  );
});

test("a name that is not a Kotlin constant, or a value needing an escape, fails naming it", () => {
  assert.throws(
    () =>
      renderStyleKey({
        keys: {
          flexGrow: "flexGrow"
        }
      }),
    /flexGrow/u
  );
  assert.throws(
    () =>
      renderStyleKey({
        keys: {
          QUOTE: 'a"b'
        }
      }),
    /QUOTE/u
  );
});
