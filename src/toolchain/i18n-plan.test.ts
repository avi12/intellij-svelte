import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { applyI18n, readI18n, withPrelude } from "./i18n.ts";

const config = {
  defaultLocale: "en",
  dir: "_locales",
  bundle: "messages.PluginBundle"
};

function project(catalogs: Readonly<Record<string, string>>) {
  const root = mkdtempSync(path.join(tmpdir(), "i18n-"));
  for (const [locale, text] of Object.entries(catalogs)) {
    mkdirSync(path.join(root, "_locales", locale), { recursive: true });
    writeFileSync(path.join(root, "_locales", locale, "messages.json"), text);
  }

  return root;
}

test("a project's catalogs become a prelude and one bundle file per locale", () => {
  const root = project({
    en: JSON.stringify({
      run: {
        message: "Run"
      }
    }),
    he: JSON.stringify({
      run: {
        message: "הרץ"
      }
    })
  });
  try {
    const { catalogs, prelude } = readI18n({
      root,
      config
    });
    assert.match(prelude, /i18n\.configure\(\{ defaultLocale: "en"/u);
    const applied = applyI18n({
      pluginXml: '<idea-plugin><action id="a" text="__MSG_run__"/></idea-plugin>',
      catalogs,
      config
    });
    assert.deepEqual(applied.files.map(({ to }) => to).toSorted(), [
      "src/main/resources/messages/PluginBundle.properties",
      "src/main/resources/messages/PluginBundle_he.properties"
    ]);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

test("a locale that disagrees with the default stops the build and names the message", () => {
  const root = project({
    en: JSON.stringify({
      run: {
        message: "Run"
      }
    }),
    he: JSON.stringify({})
  });
  try {
    assert.throws(
      () =>
        readI18n({
          root,
          config
        }),
      /he: missing "run"/u
    );
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

test("a missing default catalog names the file to write", () => {
  const root = project({ he: "{}" });
  try {
    assert.throws(
      () =>
        readI18n({
          root,
          config
        }),
      /does not exist; write the default catalog/u
    );
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

test("the prelude goes ahead of the entry module", () => {
  assert.equal(
    withPrelude({
      prelude: "a;",
      source: "b;"
    }),
    "a;\nb;"
  );
  assert.equal(
    withPrelude({
      prelude: undefined,
      source: "b;"
    }),
    "b;"
  );
});
