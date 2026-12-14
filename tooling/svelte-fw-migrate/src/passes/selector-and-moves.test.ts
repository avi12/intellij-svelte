import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { applyMigration } from "#migrate/apply.js";
import { migrate } from "#migrate/migrate.js";

/** A test-only table: one define with a selector option, and config keys that moved */
const TABLE = {
  framework: "vscode-svelte",
  modules: ["vscode-svelte/entrypoints"],
  exportForm: {
    ts: "default",
    svelte: "entrypoint"
  },
  config: {
    file: "vscode-svelte.config.ts",
    oldExport: "config",
    keyMoves: [
      {
        from: "port",
        to: "dev.server.port"
      },
      {
        from: "hostConfigFile",
        to: "vite.host"
      }
    ]
  },
  kinds: [
    {
      kind: "provider",
      newDefine: "defineProvider",
      valueTransforms: [
        {
          key: "selector",
          transform: "selector",
          languages: "languages",
          patterns: "filePatterns"
        }
      ]
    }
  ],
  cli: {
    bin: "vscode-svelte",
    commands: {},
    scripts: {}
  },
  shortcut: {
    separator: "+",
    modifiers: {},
    keys: {}
  }
};

const IMPORT = 'import { defineProvider } from "vscode-svelte/entrypoints";';

function provider(selector: string) {
  return `${IMPORT}\n\nexport default defineProvider({\n  selector: ${selector},\n  run() {}\n});\n`;
}

const CONFIG_IMPORT = 'import { defineConfig } from "vscode-svelte/entrypoints";';

describe("selector transform and nested config key moves", () => {
  let app = "";
  let tablePath = "";

  function write({ file, text }: { file: string; text: string }) {
    mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
    writeFileSync(path.join(app, file), text);
  }

  function runOn(files: Record<string, string>) {
    for (const [file, text] of Object.entries(files)) {
      write({
        file,
        text
      });
    }
    const result = migrate({
      appDirectory: app,
      tablePath
    });
    applyMigration(result);
    return result;
  }

  function read(file: string) {
    return readFileSync(path.join(app, file), "utf8");
  }

  before(() => {
    app = mkdtempSync(path.join(tmpdir(), "fw-migrate-selector-"));
    tablePath = path.join(app, "table.json");
    writeFileSync(tablePath, JSON.stringify(TABLE));
    write({
      file: "package.json",
      text: '{ "dependencies": { "vscode-svelte": "*" } }'
    });
  });

  after(() => {
    rmSync(app, {
      recursive: true,
      force: true
    });
  });

  it("splits a string, an object and an array selector into languages and filePatterns", () => {
    const { findings } = runOn({
      "src/entrypoints/a.provider.ts": provider('"svelte"'),
      "src/entrypoints/b.provider.ts": provider('{ pattern: "**/*.md" }'),
      "src/entrypoints/c.provider.ts": provider('["svelte", { language: "html" }, { pattern: "**/*.md" }]')
    });
    assert.deepEqual(findings, []);
    assert.match(read("src/entrypoints/a.provider.ts"), /languages: \["svelte"\],\n/u);
    assert.match(read("src/entrypoints/b.provider.ts"), /filePatterns: \["\*\*\/\*\.md"\],\n/u);
    assert.match(
      read("src/entrypoints/c.provider.ts"),
      /languages: \["svelte","html"\], filePatterns: \["\*\*\/\*\.md"\],\n/u
    );
    assert.doesNotMatch(read("src/entrypoints/c.provider.ts"), /selector/u);
  });

  it("is idempotent", () => {
    const { changes } = migrate({
      appDirectory: app,
      tablePath
    });
    assert.deepEqual(changes, []);
  });

  it("follows a selector that is a name to its same-file declaration", () => {
    const { findings } = runOn({
      "src/entrypoints/f.provider.ts": `const LANGUAGES = ["svelte", "html"];
${provider("LANGUAGES")}`,
      "src/entrypoints/g.provider.ts": `const ONE = "svelte";\n${provider("ONE")}`
    });
    assert.deepEqual(findings, []);
    assert.match(read("src/entrypoints/f.provider.ts"), /languages: LANGUAGES,\n/u);
    assert.match(read("src/entrypoints/g.provider.ts"), /languages: \[ONE\],\n/u);
  });

  it("leaves a non-literal selector alone and reports it with its line", () => {
    const { findings } = runOn({
      "src/entrypoints/d.provider.ts": provider("SELECTOR"),
      "src/entrypoints/e.provider.ts": provider('[...BASE, "svelte"]')
    });
    assert.deepEqual(
      findings.map(({ file, line, what }) => `${file}:${line} ${what}`),
      [
        "src/entrypoints/d.provider.ts:4 selector is not a literal selector",
        "src/entrypoints/e.provider.ts:4 selector is not a literal selector"
      ]
    );
    assert.match(read("src/entrypoints/d.provider.ts"), /selector: SELECTOR/u);
  });

  it("reports a selector whose target key exists", () => {
    const { findings } = runOn({
      "src/entrypoints/f.provider.ts": `${IMPORT}\n\nexport default defineProvider({\n  selector: "svelte",\n  languages: [],\n  run() {}\n});\n`
    });
    assert.equal(findings.at(-1)?.what, "selector cannot become languages: the key exists already");
  });

  it("creates nested config objects, merging moved keys into one", () => {
    const { findings } = runOn({
      "vscode-svelte.config.ts": `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  name: "x",\n  port: 3000,\n  hostConfigFile: "host.ts"\n});\n`
    });
    assert.deepEqual(
      findings.filter(({ file }) => file.endsWith("config.ts")),
      []
    );
    assert.equal(
      read("vscode-svelte.config.ts"),
      `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  name: "x",\n  dev: { server: { port: 3000 } },\n  vite: { host: "host.ts" }\n});\n`
    );
  });

  it("moves the only key to a dotted path with no stray blank line, idempotently", () => {
    runOn({
      "vscode-svelte.config.ts": `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  port: 5174\n});\n`
    });
    assert.equal(
      read("vscode-svelte.config.ts"),
      `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  dev: { server: { port: 5174 } }\n});\n`
    );
    const { changes } = migrate({
      appDirectory: app,
      tablePath
    });
    assert.deepEqual(
      changes.filter(({ file }) => file.endsWith("config.ts")),
      []
    );
  });

  it("removes a moved last key's line and the comma before it", () => {
    runOn({
      "vscode-svelte.config.ts": `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  dev: { open: true },\n  name: "x",\n  port: 5174\n});\n`
    });
    assert.equal(
      read("vscode-svelte.config.ts"),
      `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  dev: { open: true, server: { port: 5174 } },\n  name: "x"\n});\n`
    );
  });

  it("merges into an existing nested object and is idempotent", () => {
    runOn({
      "vscode-svelte.config.ts": `${CONFIG_IMPORT}\n\nexport const config = defineConfig({\n  dev: { open: true },\n  port: 3000,\n});\n`
    });
    assert.equal(
      read("vscode-svelte.config.ts"),
      `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  dev: { open: true, server: { port: 3000 } },\n});\n`
    );
    const { changes } = migrate({
      appDirectory: app,
      tablePath
    });
    assert.deepEqual(
      changes.filter(({ file }) => file.endsWith("config.ts")),
      []
    );
  });

  it("reports a target that exists and keeps both values", () => {
    const text = `${CONFIG_IMPORT}\n\nexport default defineConfig({\n  dev: { server: { port: 1 } },\n  port: 3000\n});\n`;
    const { findings } = runOn({ "vscode-svelte.config.ts": text });
    assert.equal(read("vscode-svelte.config.ts"), text);
    assert.match(findings.at(-1)?.what ?? "", /^port cannot move to dev\.server\.port/u);
  });
});
