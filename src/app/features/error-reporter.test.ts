import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { errorReporterKind } from "#src/pipeline/kinds/error-reporter.js";
import { ErrorReportsMessageType } from "#src/protocol/areas/platform/error-reports.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { errorReporterFeature } from "./error-reporter.ts";

const REPORT = {
  message: "boom",
  stack: "Error: boom\n  at a()",
  comment: "I clicked Save",
  pluginVersion: "1.2.3",
  ideVersion: "WebStorm 2026.3 (WS-263.1)"
};

test("submit is given the report, and what it returns is the link the IDE shows", async () => {
  const sent: unknown[] = [];
  const ide = await createFakeIde({
    features: [
      errorReporterFeature({
        submit(report) {
          sent.push(report);
          return { url: "https://example.com/issues/7" };
        }
      })
    ]
  });
  assert.deepEqual(await ide.host.sendMessage(ErrorReportsMessageType.SUBMIT_ERROR_REPORT, REPORT), {
    url: "https://example.com/issues/7",
    message: null
  });
  assert.deepEqual(sent, [REPORT]);
  await ide.stop();
});

test("a submit that returns nothing reports no link, and one that throws fails the report", async () => {
  let shouldFail = false;
  const ide = await createFakeIde({
    features: [
      errorReporterFeature({
        submit() {
          if (shouldFail) {
            throw new Error("offline");
          }
        }
      })
    ]
  });
  assert.deepEqual(await ide.host.sendMessage(ErrorReportsMessageType.SUBMIT_ERROR_REPORT, REPORT), {
    url: null,
    message: null
  });
  shouldFail = true;
  await assert.rejects(ide.host.sendMessage(ErrorReportsMessageType.SUBMIT_ERROR_REPORT, REPORT), /offline/u);
  await ide.stop();
});

test("error-reporter.ts declares the IDE's error handler and tells the host its title", async () => {
  const config = configSchema.parse({
    manifest: {
      id: "com.example.notes",
      name: "Notes",
      vendor: {
        name: "Example"
      },
      description: "Helps with notes."
    }
  });
  const { pluginXml, hostProperties, entryModule } = await bindKind(errorReporterKind).plan({
    entrypoints: [
      {
        kind: errorReporterKind.kind,
        name: "error-reporter",
        file: "/app/entrypoints/error-reporter.ts"
      }
    ],
    config,
    exportsOf: async () => ({
      errorReporter: {
        title: "Send to Notes",
        submit: () => undefined
      }
    })
  });
  assert.match(pluginXml.extensions?.join("") ?? "", /<errorHandler implementation="[\w.]+HostErrorReportSubmitter"/u);
  assert.deepEqual(hostProperties, { errorReporter: '{"title":"Send to Notes","privacyNotice":null}' });
  assert.deepEqual(entryModule.features, ["errorReporterFeature(errorReporter)"]);
  assert.ok(errorReporterKind.pattern.test("error-reporter"));
  assert.ok(!errorReporterKind.pattern.test("other.error-reporter"));
});
